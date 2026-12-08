const mongoose = require('mongoose');
const { report, patient } = require('../Schema.js');
const { logError } = require('../logger.js');
const { findAccessiblePatient, accessibleHomeIds } = require('./access');
const { GridFSBucket } = require('mongodb');
const { PDFParse } = require('pdf-parse');
const {
    GoogleGenerativeAI,
    HarmCategory,
    HarmBlockThreshold,
} = require('@google/generative-ai');

// Current stable flash model (was gemini-1.5-flash). Pinned, not the
// -latest alias, so model swaps never happen silently under this pipeline.
// Overridable for ops without a redeploy; the fallback chain below still
// applies on top of whatever primary is configured.
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
// Fallback models, tried in order when the primary fails with a retryable
// (rate-limit/overload/server) error. Comma-separated, e.g.
// 'gemini-2.5-flash,gemini-3-flash-preview'.
const GEMINI_FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || 'gemini-2.5-flash,gemini-3-flash-preview')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
// Per-stage LLM budget. A stalled model call rejects with 504 instead of
// holding the upload (and the app's spinner) indefinitely.
const GEMINI_STAGE_TIMEOUT_MS = Number(process.env.GEMINI_STAGE_TIMEOUT_MS) || 90000;
// Total budget for one upload's parse + LLM work, shared by every attempt
// so the server always settles before the app's submit timeout gives up.
// Capped at UPLOAD_TOTAL_TIMEOUT_MAX_MS no matter how the env is tuned:
// the app's timeout is a hardcoded 180 s, so a raisable total above that
// would silently re-break the guarantee. Raising the bound requires
// raising the client timeout with it (see addReport.jsx).
const UPLOAD_TOTAL_TIMEOUT_MAX_MS = 150000;
const clampTotalTimeout = (value) =>
    Math.min(
        Number(value) || UPLOAD_TOTAL_TIMEOUT_MAX_MS,
        UPLOAD_TOTAL_TIMEOUT_MAX_MS
    );
const UPLOAD_TOTAL_TIMEOUT_MS = clampTotalTimeout(
    process.env.UPLOAD_TOTAL_TIMEOUT_MS
);

// Retryable model failures: rate limits, overloads, server errors, and our
// own stage timeouts. Classification is by FIELD, not just number: the SDK
// reports HTTP failures in `.status`, while `.statusCode` is ours — our
// 504 stage timeout fails over, but our 422/502 parse failures (and any
// other app-level status) fail fast. Anything else is not retryable.
const isRetryableModelError = (error) => {
    if (error?.isPersistenceError) return false;
    if (typeof error?.status === 'number') {
        const status = error.status;
        return status === 408 || status === 429 || status >= 500;
    }
    if (typeof error?.statusCode === 'number') {
        return error.statusCode === 504;
    }
    return /429|5\d\d|overload|unavailable|rate.?limit|timeout|timed out/i.test(
        String(error?.message || '')
    );
};

// Races a model call against the stage budget. The race subscribes to the
// original promise immediately, so a late rejection after a timeout win is
// still handled and never surfaces as unhandled.
const withStageTimeout = (
    promise,
    label,
    ms = GEMINI_STAGE_TIMEOUT_MS
) => {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const error = new Error(`${label} timed out`);
            error.statusCode = 504;
            error.publicMessage = 'Analysis took too long, try again';
            reject(error);
        }, ms);
    });
    return Promise.race([promise, timeout]).finally(() =>
        clearTimeout(timer)
    );
};

// Persistence work that happens to run inside a retry closure is tagged
// so a DB failure fails fast with its own mapping instead of failing over
// to another model (and getting remapped to model overload on exhaustion).
const persistenceGuard = async (work) => {
    try {
        return await work();
    } catch (error) {
        error.isPersistenceError = true;
        throw error;
    }
};

// Runs one pipeline stage against the primary model, then each fallback in
// order, until one succeeds or a non-retryable error aborts the chain. A
// fully exhausted chain throws the last error, normalized to 503 when the
// SDK did not already attach a status. `budgetMs` caps the per-attempt
// timeout so a shared total budget can shrink later attempts; it defaults
// to the full stage budget.
const withModelFallback = async (
    attempt,
    label,
    budgetMs = () => GEMINI_STAGE_TIMEOUT_MS
) => {
    const models = [
        GEMINI_MODEL,
        ...GEMINI_FALLBACK_MODELS.filter((m) => m !== GEMINI_MODEL),
    ];
    let lastError = null;
    for (const name of models) {
        try {
            return await attempt(
                name,
                Math.min(GEMINI_STAGE_TIMEOUT_MS, budgetMs())
            );
        } catch (error) {
            lastError = error;
            if (!isRetryableModelError(error)) throw error;
        }
    }
    if (
        lastError &&
        lastError.statusCode == null &&
        !lastError.isPersistenceError
    ) {
        lastError.statusCode = 503;
        lastError.publicMessage = 'Analysis service unavailable, try again';
    }
    throw lastError;
};

// The server holds one shared mongoose connection (see index.js); every
// handler below borrows it instead of opening per-request clients.
const getDb = () => {
    if (!mongoose.connection || mongoose.connection.readyState !== 1) {
        const unavailable = new Error('MongoDB connection not established.');
        unavailable.statusCode = 503;
        unavailable.publicMessage = 'Database not available';
        throw unavailable;
    }
    return mongoose.connection.db;
};

// Model replies come wrapped in ```json fences. Extract the first balanced
// {...} object, tolerating fences or prose around it. Falls back to the
// outermost span when braces never balance (e.g. truncated output).
const extractJson = (text) => {
    const start = text.indexOf('{');
    if (start === -1) {
        throw new Error('No JSON object in model reply');
    }
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < text.length; i++) {
        const ch = text[i];
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (ch === '\\') {
                escaped = true;
            } else if (ch === '"') {
                inString = false;
            }
            continue;
        }
        if (ch === '"') {
            inString = true;
        } else if (ch === '{') {
            depth++;
        } else if (ch === '}') {
            depth--;
            if (depth === 0) {
                return JSON.parse(text.slice(start, i + 1));
            }
        }
    }
    const end = text.lastIndexOf('}');
    if (end > start) {
        return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error('No JSON object in model reply');
};

// Report dates arrive as DD/MM/YYYY (see the extraction few-shot prompt).
// Round-trip check rejects impossible calendar dates instead of letting
// them roll over (e.g. 31/02 -> March).
const parseReportDate = (value) => {
    if (typeof value === 'string') {
        const m = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) {
            const day = Number(m[1]);
            const month = Number(m[2]);
            const year = Number(m[3]);
            const d = new Date(year, month - 1, day);
            if (
                !Number.isNaN(d.getTime()) &&
                d.getDate() === day &&
                d.getMonth() === month - 1 &&
                d.getFullYear() === year
            ) {
                return d;
            }
            return new Date();
        }
    }
    return new Date();
};
const safety_settings = [
    {
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
    },
    {
        category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold: HarmBlockThreshold.BLOCK_NONE,
    },
    {
        category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
    },
    {
        category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
    },
];

const uploadpdf = async (req, res) => {
    try {
        const db = getDb();
        const { file, filename, patientId } = req.body;

        if (!file || !filename) {
            return res.status(400).json({ error: 'Missing file or filename' });
        }

        // Never trust the patient id from the client without checking that it
        // belongs to the caller's old-age home.
        const access = await findAccessiblePatient(req.session, patientId);
        if (!access) {
            return res.status(404).json({ error: 'Patient not found' });
        }
        const patientName = access.patient.name;
        const home = access.home;

        // Shared clock for the parse + both LLM stages: every attempt's
        // timeout is the smaller of the per-stage budget and the time left
        // in the total upload budget, so the server always settles (success
        // or 504/503) before the app's own submit timeout gives up.
        const uploadStartedAt = Date.now();
        const stageBudgetMs = () =>
            Math.max(
                1000,
                Math.min(
                    GEMINI_STAGE_TIMEOUT_MS,
                    UPLOAD_TOTAL_TIMEOUT_MS - (Date.now() - uploadStartedAt)
                )
            );

        const uploadFile = async (data, name) => {
            const buffer = Buffer.from(data, 'base64');
            const bucket = new GridFSBucket(db);
            let parsed;
            try {
                const pdfParser = new PDFParse({ data: buffer });
                const pdfResult = await withStageTimeout(
                    pdfParser.getText(),
                    'PDF text extraction',
                    stageBudgetMs()
                );
                parsed = pdfResult.text;
                await pdfParser.destroy();
            } catch (pdfError) {
                // A stage timeout already carries its own 504 mapping; only
                // genuine parse failures become 422.
                if (pdfError.statusCode == null) {
                    pdfError.statusCode = 422;
                    pdfError.publicMessage =
                        'Could not extract text from the PDF';
                }
                throw pdfError;
            }
            async function function1(parsed, modelName, ms) {
                const apiKey = process.env.GEMINI_API_KEY;
                const genAI = new GoogleGenerativeAI(apiKey);

                const model = genAI.getGenerativeModel({
                    model: modelName,
                    systemInstruction:
                        'If input is not related to medical diagnosis must respond with only {\n"medicalQuery":"no"\n}',
                });
                const generationConfig = {
                    temperature: 0,
                    topP: 0.95,
                    topK: 64,
                    maxOutputTokens: 8192,
                    responseMimeType: 'text/plain',
                };
                const chatSession = model.startChat({
                    generationConfig,
                    safety_settings,
                    history: [
                        {
                            role: 'user',
                            parts: [
                                {
                                    text: "the user will give you the parsed test report  and you should give response as health parameter and it's value as key value pair in a object and also fetch date and include in the output at first position.",
                                },
                                {
                                    text: 'Vijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   SerumRef no.:\nURIC ACID\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nUric Acid\n2.6 - 6.0  mg/dL4.0\n:\nMethod : Uricase Peroxidase\nComments / Interpretation :\n----------------------------------\n- Useful for monitoring therapeutic management of gout and chemotherapeutic treatment of neoplasms.\nUREA\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nUrea\nAdult       : 17  -  43 mg/dL\nNewborn : 8.4 - 25.8 mg/dL\nChildren   : 10.8 - 38.4 mg/dL\nInfant      : 10.8 - 38.4 mg/dL\n16\n:\nMethod : Urease / GLDH\nComments / Interpretation :\n---------------------------------\n- In conjunction with serum creatinine, urea level aids in differential diagnosis of Pre-Renal, Renal and Post-Renal hyperuremia.\nCREATININE\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nCreatinine\nAdult Female : 0.6 - 1.0 mg/dL\nNeonate         : 0.3 - 1.0 mg/dL\nInfant             : 0.2 - 0.4 mg/dL\nChildren         : 0.3 - 0.8 mg/dL\n0.5\n:\nMethod : Jaffe Kinetic IDMS\nComments / Interpretation :\n-------------------------------\n- Useful in the diagnosis renal insufficiency and is more specific and sensitive indicator of renal disease than of BUN.\n- Use of simultaneously BUN and creatinine levels provide more information in the diagnosis of renal insufficiency.\nELECTROLYTES\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nSodium\n136 - 146  mmol/L138\n:\nMethod : ISE INDIRECT\nPotassium\n3.5 - 5.1  mmol/L5.0\n:\nMethod : ISE INDIRECT\nChlorides\n101 - 109  mmol/L101\n:\nMethod : ISE INDIRECT\n*141922478*\nReleased Date \n:\n24/03/2019  11:26\nPage 1 of 7\n\nVijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   SerumRef no.:\nComments / Interpretation :\n---------------------------------\nSodium :-\n- Useful in the diagnosis and treatment of dehydration, overhydration. Hypernatremia suggests dehydration and Hyponatremia\n  (<130 mmol/L) suggests overhydration.\n- Levels of sodium when evaluated with electrolytes aid in assessing acid base balance, water balance and water intoxication.\nPotassium :-\n- Useful in evaluation of electrolyte balance, cardiac arrhythmia, muscular weakness, hepatic encephalopathy and renal failure.\nChloride :-\n- Useful, when assayed along with Sodium, Potassium and bicarbonate in assessment of electrolyte, acid base and water \n  balance.\nDR S G ALI HATIM\nCONSULTANT BIOCHEMIST\n*141922478*\nReleased Date \n:\n24/03/2019  11:26\nPage 2 of 7\n\nVijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   Fluoride PlasmaRef no.:\nFASTING PLASMA GLUCOSE (FPG)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nFasting Plasma Glucose\nNormal : 70-100 mg/dL\nImpaired Fasting Glucose : 101-125 mg/dL\nDiabetes : >/=126  mg/dL\n:201\nMethod : Hexokinase\nComments / Interpretation :\n---------------------------------\n- ADA Guidelines (2018) are adopted for the evaluation of Diabetic Status.\nPOST LUNCH PLASMA GLUCOSE (PLPG)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\n2 hrs Post Lunch Plasma Glucose\nNormal : 100-140 mg/dL\nImpaired Glucose Tolerance : 141-199 mg/dL\nDiabetes : >/=200  mg/dL\n:212\nMethod : Hexokinase\nComments / Interpretation :\n---------------------------------\n- ADA Guidelines (2018) are adopted for the evaluation of Diabetic Status.\nDR S G ALI HATIM\nCONSULTANT BIOCHEMIST\nCertificate # MC-2657\nNABL Accredited\n*141922478*\nReleased Date \n:\n24/03/2019  16:09\nPage 3 of 7\n\nVijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   Whole Blood - EDTARef no.:\nCOMPLETE BLOOD PICTURE (CBP)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nHaemoglobin\n12.0 - 15.0  g/dL\n:11.2\nPhotometric measurement\nTotal RBC Count\n3.8 - 4.8  millions/cumm4.38\n:\nCoulter Principle\nPacked Cell Volume / Hematocrit\n36.0 - 46.0  Vol%\n:34.2\nCalculated\nMCV\n83.0 - 101.0  fl\n:78.1\nDerived from RBC Histogram\nMCH\n27 - 32  pg\n:25.7\nCalculated\nMCHC\n31.5 - 34.5  gm/dL32.9\n:\nCalculated\nRDW\n11.6 - 14.0  %\n:16.8\nDerived from RBC Histogram\nTotal WBC Count\n4000 - 10000  Cells/cumm6400\n:\nCoulter Principle\nDifferential count\nNeutrophils\n40 - 80  %60\n:\nVCSn Technology &  Microscopy\nLymphocytes\n20 - 40  %28\n:\nVCSn Technology &  Microscopy\nEosinophils\n1 - 6  %2\n:\nVCSn Technology &  Microscopy\nMonocytes\n2 - 10  %9\n:\nVCSn Technology &  Microscopy\nBasophils\n0 - 2  %1\n:\nVCSn Technology &  Microscopy\nAbsolute Leucocyte Count\nAbsolute Neutrophil Count\n2000 - 7000  Cells/cumm3900\n:\nMethod : Calculation\nAbsolute Lymphocyte Count\n1000 - 3000  Cells/cumm1800\n:\nMethod : Calculation\nAbsolute Eosinophil Count\n20 - 500  Cells/cumm100\n:\nMethod : Calculation\nAbsolute Monocyte Count\n200 - 1000  Cells/cumm600\n:\nMethod : Calculation\nNABL Accredited\n*141922478*\nReleased Date \n:\n24/03/2019  12:09\nPage 4 of 7\n\nVijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   Whole Blood - EDTARef no.:\nCOMPLETE BLOOD PICTURE (CBP)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nPlatelet Count\n150000 - 410000  /cumm\n:427000\nCoulter Principle\nPeripheral Smear\nRBC\nNormocytic Normochromic with mild anisocytosis\n:\nMicroscopy : Leishman stain/Modified Giemsa Stain\nWBC\nNormal in morphology,maturity and distribution\n:\nMicroscopy : Leishman stain/Modified Giemsa Stain\nPlatelets\nAdequate\n:\nMicroscopy : Leishman stain/Modified Giemsa Stain\nDR.DILIP KUMAR DAS\nCONSULTANT PATHOLOGIST\nCertificate # MC-2657\nNABL Accredited\n*141922478*\nReleased Date \n:\n24/03/2019  12:09\nPage 5 of 7\n\nVijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   UrineRef no.:\nCOMPLETE URINE EXAMINATION (CUE)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nMacroscopic Examination\nColour\nPale YellowPale Yellow\n:\nAppearance\nClearClear\n:\nSpecific Gravity\n1.003 - 1.0301.010\n:\nIon Exchange\nReaction/pH\n4.6 - 8Alkaline (7.5)\n:\nDouble Indicator\nProtein\nNil - TraceNil\n:\nProtein error of Indicator\nGlucose\nNilNil\n:\nGOD-POD\nUrobilinogen\nNANormal\n:\nModified Ehrlich reaction\nBilirubin\nNegativeNegative\n:\nDiazonium method\nKetones\nNegativeNegative\n:\nNitroprusside reaction\nNitrites\nNegativeNegative\n:\nDiazonium method\nMicroscopic Examination\nPus Cells\n0 - 5  Cells / HPF1-2/HPF\n:\nR.B.C\n0 - 2  Cells / HPFNil\n:\nEpithelial Cells\n0 - 5  Cells / HPF1-2/HPF\n:\nCasts\nNil/LPFNil\n:\nCrystals\nNilNil\n:\nMethod\nReagent Strip Method, Microscopy.\n:\nDR.ASIMA MUBEEN QUADRI\nCONSULTANT PATHOLOGIST\nCertificate # MC-2657\nNABL Accredited\n*141922478*\nReleased Date \n:\n25/03/2019  15:20\nPage 6 of 7\n\nVijaya Diagnostic Centre\n3-6-16 & 17, Street No. 19, Basheerbagh, Hyderabad - 500 029\nLABORATORY TEST REPORT \n07:16:   3/24/2019Regn DateSample Collection:   24/03/2019   07:24\n:Print DateName15:2725/03/2019:\nMRS. G V RAMANI\n:Regn No/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn CentreAmeerpetRef  By:   Dr. RAGHU K\nSample Type :   SerumRef no.:\nLIPID PROFILE (LP)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nSerum Status\nClear\n:\nTriglycerides\nDesirable Level : < 150 mg/dL\nBorderline         : 150 - 199 mg/dL\nHigh                  : 200 - 499 mg/dL\nVery High         : > 499 mg/dL\n212\n:\nMethod : GPO-POD\nTotal Cholesterol\nDesirable Level : < 200 mg/dL\nBorderline         : 200 - 239 mg/dL\nUndesirable       : > 239 mg/dL\n161\n:\nMethod : CHOD-POD\nLDL Cholesterol.\nOptimal             : < 100 mg/dL\nNear Optimal    : 100 - 129 mg/dL\nBorderline High : 130 - 159 mg/dL\nHigh                   : 160 - 189 mg/dL\nVery High           : > 189 mg/dL\n83\n:\nMethod: Calculation\nHDL Cholesterol\nDesirable Level : > 59 mg/dL\nOptimal            : 40 - 59 mg/dL\nUndesirable      : < 40 mg/dL\n36\n:\nMethod : Enzymatic Immunoinhibition\nVLDL\n< 30  mg/dL42\n:\nMethod: Calculation\nTotal Cholesterol/HDL Cholesterol Ratio\nLow Risk         : 3.3 - 4.4\nAverage Risk    : 4.5 - 7.1\nModerate Risk : 7.2 - 11.0\n4.47\n:\nMethod: Calculation\nLDL Cholesterol/HDL Cholesterol Ratio\nDesirable Level : 0.5 - 3.0\nBorderline Risk : 3.0 - 6.0\nHigh Risk          : > 6.0\n2.29\n:\nMethod: Calculation\nComments / Interpretation :\n---------------------------------\n- Lipid profile is a panel of blood tests that serves as an initial broad medical screening tool for abnormalities in lipids, the\n  results of this tests can identify certain genetic diseases and can determine approximate risks for cardiovascular disease,\n  certain forms of pancreatitis and other diseases.\nDR S G ALI HATIM\nCONSULTANT BIOCHEMIST\nCertificate # MC-2657\nNABL Accredited\n*141922478*\nReleased Date \n:\n24/03/2019  12:21\nPage 7 of 7\n\nLABORATORY TEST REPORT \n07:16\n:\n24/03/2019Regn DateSample Collection\n:\n24/03/2019   07:24\n:\nPrint DateName15:2725/03/2019\n:\nMRS. G V RAMANI\n:\nRegn No\n/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn Centre\nAmeerpetRef  By\n:\nDr. RAGHU K\nSample Type :\nWhole Blood - EDTA\nRef no.:\nGLYCOSYLATED HAEMOGLOBIN (HbA1c)\nTEST NAMERESULTBIOLOGICAL REFERENCE INTERVAL\nGlycosylated Haemoglobin\nNon Diabetic : < 5.6% \nPrediabetic Range : 5.7 - 6.4%\nDiabetic Range : > 6.5%\n8.3\n:\nMethod : High Performance Liquid Chromatography (HPLC)\nComments / Interpretation :\n---------------------------------\n- Glycosylated hemoglobin is proportional to mean plasma glucose level during previous 6-12 weeks.\n- Values may not be comparable with different methodologies and even different laboratories using the same methodology.\n- Perform A1c at least twice annually in Diabetes patients to ascertain meeting of goals\n- Perform A1c test quarterly in Diabetes patients whose therapy has changed and who are not meeting goals\n- Recommended goal of A1c is < 7%\n- ADA Guidelines 2016.\n*141922478*\nReleased Date :\n24/03/2019  11:41\nPage 1 of 2\n\nLABORATORY TEST REPORT \n07:16\n:\n24/03/2019Regn DateSample Collection\n:\n24/03/2019   07:24\n:\nPrint DateName15:2725/03/2019\n:\nMRS. G V RAMANI\n:\nRegn No\n/:\n141922478\nAge / Sex\nFemale54 Years\n:Regn Centre\nAmeerpetRef  By\n:\nDr. RAGHU K\nSample Type :\nWhole Blood - EDTA\nRef no.:\nDR S G ALI HATIM\nCONSULTANT BIOCHEMIST\nCertificate # MC-2657\n*141922478*\nReleased Date :\n24/03/2019  11:41\nPage 2 of 2\n\nBio-Rad CDM SystemPATIENT REPORT\nCDM 5.1 VII TURBO InstrumentV2TURBO_A1c_2.0\nPatient DataAnalysis Data \nSample ID: 141922478Analysis Performed: 24/03/2019 10:56:16\nPatient ID: Injection Number: 13713\nName: Run Number: 692\nPhysician:Rack ID:\nSex: Tube Number:9\nDOB: Report Generated:24/03/2019 11:01:12\nOperator ID:\nComments:\nNGSPRetentionPeak\nPeak Name%Area %Time (min)Area\nA1a--- 1.5 0.16315349\nA1b--- 2.5 0.23324922\nLA1c--- 2.3 0.38523384\nA1c8.3*--- 0.48569821\nP3--- 4.0 0.76439918\nP4--- 1.5 0.85215086\nAo--- 81.1 1.000807659\n*Values outside of expected ranges\nTotal Area:996,138*\nHbA1c (NGSP) = 8.3* % \n0.000.250.500.751.001.251.50\n0.0\n2.5\n5.0\n7.5\n10.0\n12.5\n15.0\n17.5\n20.0\nTime (min.)\n%A1c\n - \n0.16\n - \n0.23\n - \n0.39\nA1c  - \n0.49\n - \n0.76\n - \n0.85\n - \n1.00',
                                },
                            ],
                        },
                        {
                            role: 'model',
                            parts: [
                                {
                                    text: '```json\n{\n"medicalQuery":"yes",\n  "date": "24/03/2019",\n  "Uric Acid": "4.0 mg/dL",\n  "Urea": "16 mg/dL",\n  "Creatinine": "0.5 mg/dL",\n  "Sodium": "138 mmol/L",\n  "Potassium": "5.0 mmol/L",\n  "Chlorides": "101 mmol/L",\n  "Fasting Plasma Glucose": "201 mg/dL",\n  "2 hrs Post Lunch Plasma Glucose": "212 mg/dL",\n  "Haemoglobin": "11.2 g/dL",\n  "Total RBC Count": "4.38 millions/cumm",\n  "Packed Cell Volume / Hematocrit": "34.2 Vol%",\n  "MCV": "78.1 fl",\n  "MCH": "25.7 pg",\n  "MCHC": "32.9 gm/dL",\n  "RDW": "16.8 %",\n  "Total WBC Count": "6400 Cells/cumm",\n  "Neutrophils": "60 %",\n  "Lymphocytes": "28 %",\n  "Eosinophils": "2 %",\n  "Monocytes": "9 %",\n  "Basophils": "1 %",\n  "Absolute Neutrophil Count": "3900 Cells/cumm",\n  "Absolute Lymphocyte Count": "1800 Cells/cumm",\n  "Absolute Eosinophil Count": "100 Cells/cumm",\n  "Absolute Monocyte Count": "600 Cells/cumm",\n  "Platelet Count": "427000 /cumm",\n  "RBC": "Normocytic Normochromic with mild anisocytosis",\n  "WBC": "Normal in morphology,maturity and distribution",\n  "Platelets": "Adequate",\n  "Colour": "Pale Yellow",\n  "Appearance": "Clear",\n  "Specific Gravity": "1.010",\n  "Reaction/pH": "Alkaline (7.5)",\n  "Protein": "Nil",\n  "Glucose": "Nil",\n  "Urobilinogen": "Normal",\n  "Bilirubin": "Negative",\n  "Ketones": "Negative",\n  "Nitrites": "Negative",\n  "Pus Cells": "1-2/HPF",\n  "R.B.C": "Nil",\n  "Epithelial Cells": "1-2/HPF",\n  "Casts": "Nil",\n  "Crystals": "Nil",\n  "Serum Status": "Clear",\n  "Triglycerides": "212 mg/dL",\n  "Total Cholesterol": "161 mg/dL",\n  "LDL Cholesterol": "83 mg/dL",\n  "HDL Cholesterol": "36 mg/dL",\n  "VLDL": "42 mg/dL",\n  "Total Cholesterol/HDL Cholesterol Ratio": "4.47",\n  "LDL Cholesterol/HDL Cholesterol Ratio": "2.29",\n  "Glycosylated Haemoglobin": "8.3 %"\n}\n```',
                                },
                            ],
                        },
                        {
                            role: 'user',
                            parts: [
                                {
                                    text: '\nPage\n3\n/\n19\nPractice Questions\n1. Construct a TM for L\nPage 1 of 19UNIT 3Syllabus: TM: Definition of TM, Structural representation of TM, Construction of TMCompiler: Definition of Compiler, Phases of Compiler, Lexical Analysis, Input Buffering.========================================================================Turing MachineTopics to be Discussed:→ Introduction→ Configuration→ Definition→ REC & Recursive→ Construction of TMIntroduction→ Mathematical Model of General-Purpose Computer→ Languages accepted by TM are called REL.→ Consists of input tape of Infinite length, read-write head and a finite control.Configuration Can also be said FA + [ RW head] + [ left | Right Direction] Can also be said Two stack FA. PDA = FA + 1 stack, 7 tuple systemDefinitionsA TM is a 7-tuple systemTM Μ= (Q, ∑, Ґ, δ, q0, B, F)DTM → δ: Q X Ґ → Q X Ґ { L, R }NTM → δ: Q X Ґ → 2 Q X Ґx {L, R}\nPage 1 of 19\nPage 2 of 19Variants of TM One-way Infinite Tape TM Two-way Infinite Tape TM Multitape Infinite Tape TM Multitape and Multihead Multidimensional TM Universal TM 2 stack PDA FA + 2 stack========================================================================Functions of TM1. Acceptor: (TM accepts REL) → transducer. If w ∈ REC, it always halts at finalstate. If w ∉ REL, it may halt at non finalstate or it may never halt (Entersinto loop).2. Enumerator: It enumerates the language.========================================================================TM that halts at FSHalting TM1. Final state + Halt → accepts w ∈ L (TM)2. Non-final + Halt → Not accept w ∉ L (TM)3. ∞- loop or No Halt → can’t conclude w ∈ L (TM)w ∉ L (TM)HTM: if w ∈ L halts at final state If w ∉ L halts at non finalEffective order lexicographical order.\nPage 2 of 19\nPage 3 of 19Construction of TM: How to remember a symbolFA========================================================================Practice Questions1. Construct a TM for L = {an bn | n >= 1}No of states required: 5========================================================================2. Construct a TM for L = {an bn cn | n >= 1} → PDA does not accept.Number of of states required: 6.\nPage 3 of 19\nPage 4 of 19========================================================================3. L = {Ending with 00}========================================================================4. L = {Ending with abb}========================================================================5. TM that accepts palindromes of strings over the alphabet ∑ = {a, b}Q: # states for even palindrome ---------------------Q: # states for odd palindrome ----------------------========================================================================6. 1’s complement of a binary number.========================================================================\nPage 4 of 19\nPage 5 of 197. 2’s compliment of a binary number.# 3 states========================================================================8. TM for unary adder.# of states.========================================================================9. TM for the increment of a binary number.# States required.========================================================================10. TM for the decrement of a binary number.Q: The input string is 10001Q: # states required to decrement the w = 1000========================== =============================================\nPage 5 of 19\nFind in document\nUNIT_3_ACD NOTES.pdf\nOpen with Google Docs\n Share\n\nPage 3 of 19',
                                },
                            ],
                        },
                        {
                            role: 'model',
                            parts: [{ text: '{\n"medicalQuery":"no"\n}\n' }],
                        },
                    ],
                });
                const result = await withStageTimeout(
                    chatSession.sendMessage(
                        'the below information will provide you a data of test report file , fetch the parameters as json object and If data is not related to medical diagnosis must respond with only {\n"medicalQuery":"no"\n} \n' +
                            parsed
                    ),
                    'Report extraction',
                    ms
                );
                const matter = result.response.text();
                let jsonObject;
                try {
                    jsonObject = extractJson(matter);
                } catch (parseError) {
                    parseError.statusCode = 422;
                    parseError.publicMessage =
                        'Could not parse report data from the document';
                    throw parseError;
                }
                if (jsonObject['medicalQuery'] == 'no') {
                    return false;
                }

                return jsonObject;
            }
            const response = await withModelFallback(
                (name, ms) => function1(parsed, name, ms),
                'Report extraction',
                stageBudgetMs
            );
            if (response === false) {
                return { fileId: null, jsonObject: null };
            }

            const jsonObject = response;

            // Opened only after extraction succeeds: a parse failure or a
            // non-medical file must not leave a dangling upload stream.
            const uploadStream = bucket.openUploadStream(name);
            const fileId = uploadStream.id;
            await new Promise((resolve, reject) => {
                uploadStream.end(buffer, (error) => {
                    if (error) {
                        logError(req, error);
                        // Partial chunks may already be stored - remove them
                        // instead of orphaning a headless upload.
                        new GridFSBucket(db)
                            .delete(fileId)
                            .catch(() => {});
                        reject(error);
                    } else {
                        resolve(fileId);
                    }
                });
            });

            return { fileId, jsonObject };
        };
        const fileDetails = file ? await uploadFile(file, filename) : null;
        if (fileDetails.fileId === null) {
            return res.json(false);
        }
        const fileId = fileDetails.fileId;
        const jsonObject = fileDetails.jsonObject;

        async function function2(fileId, jsonObject, extractedValues, patientId, name, home, modelName, ms) {
            const apiKey = process.env.GEMINI_API_KEY;
            const genAI = new GoogleGenerativeAI(apiKey);
            const model = genAI.getGenerativeModel({
                model: modelName,
                systemInstruction:
                    'you are a medical reports analyzer which analyze the reports and give output in a specific format where the  Keys are summary of analysis, Date of report , Precautions, Possible disease risks, severity rating out of 10, which specialist(one or less) is needed. the format of output should be in:  Short-Analysis:String,Precautions:Array,Possible-disease risks:Array,Severity:int,specialist:String as json format\n',
            });
            const generationConfig = {
                temperature: 0,
                topP: 0.95,
                topK: 64,
                maxOutputTokens: 8192,
                responseMimeType: 'text/plain',
            };
            const chatSession = model.startChat({
                generationConfig,
                safety_settings,
                history: [
                    {
                        role: 'user',
                        parts: [
                            {
                                text: '{\n  "date": "24/03/2019",\n  "Uric Acid": "4.0 mg/dL",\n  "Urea": "16 mg/dL",\n  "Creatinine": "0.5 mg/dL",\n  "Sodium": "138 mmol/L",\n  "Potassium": "5.0 mmol/L",\n  "Chlorides": "101 mmol/L",\n  "Fasting Plasma Glucose": "201 mg/dL",\n  "2 hrs Post Lunch Plasma Glucose": "212 mg/dL",\n  "Haemoglobin": "11.2 g/dL",\n  "Total RBC Count": "4.38 millions/cumm",\n  "Packed Cell Volume / Hematocrit": "34.2 Vol%",\n  "MCV": "78.1 fl",\n  "MCH": "25.7 pg",\n  "MCHC": "32.9 gm/dL",\n  "RDW": "16.8 %",\n  "Total WBC Count": "6400 Cells/cumm",\n  "Neutrophils": "60 %",\n  "Lymphocytes": "28 %",\n  "Eosinophils": "2 %",\n  "Monocytes": "9 %",\n  "Basophils": "1 %",\n  "Absolute Neutrophil Count": "3900 Cells/cumm",\n  "Absolute Lymphocyte Count": "1800 Cells/cumm",\n  "Absolute Eosinophil Count": "100 Cells/cumm",\n  "Absolute Monocyte Count": "600 Cells/cumm",\n  "Platelet Count": "427000 /cumm",\n  "RBC": "Normocytic Normochromic with mild anisocytosis",\n  "WBC": "Normal in morphology,maturity and distribution",\n  "Platelets": "Adequate",\n  "Colour": "Pale Yellow",\n  "Appearance": "Clear",\n  "Specific Gravity": "1.010",\n  "Reaction/pH": "Alkaline (7.5)",\n  "Protein": "Nil",\n  "Glucose": "Nil",\n  "Urobilinogen": "Normal",\n  "Bilirubin": "Negative",\n  "Ketones": "Negative",\n  "Nitrites": "Negative",\n  "Pus Cells": "1-2/HPF",\n  "R.B.C": "Nil",\n  "Epithelial Cells": "1-2/HPF",\n  "Casts": "Nil",\n  "Crystals": "Nil",\n  "Serum Status": "Clear",\n  "Triglycerides": "212 mg/dL",\n  "Total Cholesterol": "161 mg/dL",\n  "LDL Cholesterol": "83 mg/dL",\n  "HDL Cholesterol": "36 mg/dL",\n  "VLDL": "42 mg/dL",\n  "Total Cholesterol/HDL Cholesterol Ratio": "4.47",\n  "LDL Cholesterol/HDL Cholesterol Ratio": "2.29",\n  "Glycosylated Haemoglobin": "8.3 %"\n}\n',
                            },
                        ],
                    },
                    {
                        role: 'model',
                        parts: [
                            {
                                text: '```json\n{\n  "Short-Analysis": "The report indicates borderline high fasting and post-lunch blood sugar levels, suggesting prediabetes or diabetes. Elevated HbA1c further supports this. Lipid profile shows slightly elevated triglycerides and LDL cholesterol, increasing cardiovascular risk. Mild urinary tract infection is also observed.",\n  "Date of report": "24/03/2019",\n  "Precautions": [\n    "Follow a balanced diet low in carbohydrates and sugars.",\n    "Engage in regular physical activity.",\n    "Maintain healthy weight.",\n    "Drink plenty of water.",\n    "Monitor blood sugar levels regularly."\n  ],\n  "Possible-disease risks": [\n    "Prediabetes",\n    "Type 2 Diabetes",\n    "Dyslipidemia",\n    "Cardiovascular disease",\n    "Urinary Tract Infection"\n  ],\n  "Severity": 6,\n  "specialist": "Endocrinologist"\n}\n```\n',
                            },
                        ],
                    },
                ],
            });
            const valuej = JSON.stringify(jsonObject);
            const result = await withStageTimeout(
                chatSession.sendMessage(valuej),
                'Report analysis',
                ms
            );
            let analysisjson;
            try {
                analysisjson = extractJson(result.response.text());
            } catch (parseError) {
                parseError.statusCode = 502;
                parseError.publicMessage =
                    'Report analysis failed to produce valid output';
                throw parseError;
            }
            // Persisted in one save: report doc and patient link are
            // created together, so there is no half-written window. If the
            // patient link fails below, the just-created report is rolled
            // back; the caller additionally removes the GridFS file.
            const patientDetails = await persistenceGuard(() =>
                patient.findOne({ _id: patientId })
            );
            if (!patientDetails) {
                const missing = new Error('Patient not found');
                missing.statusCode = 404;
                missing.publicMessage = 'Patient not found';
                throw missing;
            }
            const reportDate =
                jsonObject.date ?? jsonObject.Date ??
                jsonObject['Date of report'];
            let created;
            try {
                created = await new report({
                    precautions: analysisjson['Precautions'],
                    summary: analysisjson['Short-Analysis'],
                    possibleDiseases: analysisjson['Possible-disease risks'],
                    severity: analysisjson['Severity'],
                    specialistReq: analysisjson['specialist'],
                    patient: name,
                    patientId,
                    oldAgeHomeId: home._id,
                    oldAgeHomeName: home.name,
                    file: fileId,
                    valuesFromReport: extractedValues,
                    dateOfReport: parseReportDate(reportDate),
                    doctorNotes: '',
                }).save();
                const listofreports = patientDetails.unverifiedreports || [];
                listofreports.push(created._id);
                patientDetails.unverifiedreports = listofreports;
                await patientDetails.save();
            } catch (dbError) {
                if (created?._id) {
                    await report
                        .deleteOne({ _id: created._id })
                        .catch(() => {});
                }
                dbError.isPersistenceError = true;
                throw dbError;
            }
            return true;
        }
        let analysis_response;
        try {
            // Enrich once, outside the retry chain: retries must snapshot
            // extraction-only values, never patient context mixed in by a
            // previous attempt.
            const extractedValues = { ...jsonObject };
            jsonObject['chronic conditions'] = await persistenceGuard(() =>
                patient
                    .findOne({ _id: patientId })
                    .select({ chronics: 1, '-_id': 1 })
            );
            jsonObject['medications'] = await persistenceGuard(() =>
                patient
                    .findOne({ _id: patientId })
                    .select({ Medications: 1, '-_id': 1 })
            );
            analysis_response = await withModelFallback(
                (name, attemptMs) =>
                    function2(
                        fileId,
                        jsonObject,
                        extractedValues,
                        patientId,
                        patientName,
                        home,
                        name,
                        attemptMs
                    ),
                'Report analysis',
                stageBudgetMs
            );
        } catch (analysisError) {
            // The file is already in GridFS with no report pointing at it -
            // remove it instead of orphaning it.
            await new GridFSBucket(db)
                .delete(fileId)
                .catch(() => {});
            throw analysisError;
        }
        return res.json({ data: true });
    } catch (error) {
        logError(req, error);
        if (error.statusCode) {
            return res
                .status(error.statusCode)
                .json({ error: error.publicMessage || 'Request failed' });
        }
        res.status(500).json({ error: 'Failed to save pdf details' });
    }
};

const pdfid = async (req, res) => {
    try {
        // Fail on DB-down before any query so this surfaces as 503.
        const db = getDb();
        if (!mongoose.Types.ObjectId.isValid(req.query.id)) {
            return res.status(404).send('Not found');
        }
        const fileId = new mongoose.Types.ObjectId(req.query.id);

        // PDFs are attached to a report; only serve files whose report belongs
        // to one of the caller's old-age homes.
        const reportInfo = await report.findOne({ file: fileId });
        if (!reportInfo) {
            return res.status(404).send('Not found');
        }
        const homeIds = await accessibleHomeIds(req.session);
        if (!homeIds.includes(String(reportInfo.oldAgeHomeId))) {
            return res.status(404).send('Not found');
        }

        const gfs = new GridFSBucket(db, { bucketName: 'fs' });

        res.set('Content-Type', 'application/pdf');

        const readStream = gfs.openDownloadStream(fileId);
        readStream.on('error', (error) => {
            logError(req, error);
            if (!res.headersSent) res.status(404).send('Not found');
            else res.end();
        });
        readStream.pipe(res);
    } catch (err) {
        logError(req, err);
        if (!res.headersSent) {
            if (err.statusCode) {
                return res.status(err.statusCode).send(err.publicMessage || 'Request failed');
            }
            return res.status(500).send('Internal server error');
        }
        res.end();
    }
};

module.exports = { uploadpdf, pdfid, extractJson, parseReportDate, isRetryableModelError, withStageTimeout, withModelFallback, clampTotalTimeout, UPLOAD_TOTAL_TIMEOUT_MAX_MS };
