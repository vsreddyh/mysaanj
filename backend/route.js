const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const {getReport, getReports, getPatient,getPatientCard,addkey,deletekey, setPatient, updatePatient, getPatients, getOldageHomeInfo,getDoctorInfo, count, reviewreport} = require('./controllers/get_set')
const {signupcaretaker, signupdoctor, logincaretaker,logindoctor, checksession,deletesession} = require('./controllers/sessions')
const {uploadpdf,pdfid} = require('./controllers/LLM')
const {
    objectIdQuery,
    optionalObjectIdQuery,
    validateSetPatient,
    validateUpdatePatient,
    validateReviewReport,
    validateKey,
    validateDeleteKey,
    validateUpload,
} = require('./validate')

const requireSession = (req, res, next) => {
    if (!req.session || !req.session.type || !req.session.oldageid) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
};

// Prototype-grade abuse caps (in-memory store, single instance).
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, try again later' },
});
const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, try again later' },
});

// Public aggregate counter used by the landing screen; contains no PHI.
router.get('/count', count)

// Session endpoints are unauthenticated by design; everything below them
// requires a live session and is scoped to that session's old-age home(s).
router.post('/signupcaretaker', authLimiter, signupcaretaker)
router.post('/signupdoctor', authLimiter, signupdoctor)
router.post('/logincaretaker', authLimiter, logincaretaker)
router.post('/logindoctor', authLimiter, logindoctor)
router.get('/checksession', checksession)
router.post("/deletesession",deletesession)

router.use(requireSession)

router.get('/getreport', objectIdQuery, getReport)
router.get('/getreports', getReports)
router.post('/setPatient', validateSetPatient, setPatient)
router.post('/updatepatient', validateUpdatePatient, updatePatient)
router.get('/getpatient', objectIdQuery, getPatient)
router.get('/getpatientcard', objectIdQuery, getPatientCard)
router.get('/getpatients', getPatients)
router.get('/getoldagehomeinfo', optionalObjectIdQuery, getOldageHomeInfo)
router.get('/getdoctorinfo', objectIdQuery, getDoctorInfo)
router.post('/upload', uploadLimiter, validateUpload, uploadpdf)
router.post('/addkey', validateKey, addkey)
router.post('/deletekey', validateDeleteKey, deletekey)
router.post('/reviewreport', validateReviewReport, reviewreport)
router.get("/getpdf", objectIdQuery, pdfid)
module.exports = router
