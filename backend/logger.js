// Structured error logging with no patient data: only the error's class,
// code and any coded status - never messages (Mongo messages can embed
// field values like emails) and never request bodies.
const logError = (req, err) => {
    console.error(
        JSON.stringify({
            ts: new Date().toISOString(),
            method: req?.method,
            path: req?.path,
            name: err?.name,
            code: err?.code,
            statusCode: err?.status || err?.statusCode,
        })
    );
};

module.exports = { logError };
