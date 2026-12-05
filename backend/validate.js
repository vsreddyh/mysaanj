const { body, query, validationResult } = require('express-validator');

// 400 with field names only - never echo values back.
const failOnInvalid = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: 'Invalid request',
            details: [...new Set(errors.array().map((e) => e.path))],
        });
    }
    return next();
};

const objectIdQuery = [
    query('id').isMongoId().withMessage('id must be an ObjectId'),
    failOnInvalid,
];

const optionalObjectIdQuery = [
    query('id').optional().isMongoId().withMessage('id must be an ObjectId'),
    failOnInvalid,
];

const validateSetPatient = [
    body('name').isString().isLength({ min: 1, max: 100 }),
    body('DOB').isISO8601().withMessage('DOB must be a valid date'),
    body('gender').optional().isIn(['M', 'F']),
    body('bloodGroup').optional().isString().isLength({ max: 10 }),
    body('weight').optional().isFloat({ min: 0 }),
    body('chronics').optional().isString().isLength({ max: 2000 }),
    body('Medications').optional().isString().isLength({ max: 2000 }),
    failOnInvalid,
];

const validateReviewReport = [
    body('id').isMongoId().withMessage('id must be an ObjectId'),
    // An empty note would mark the report verified with no medical advice
    // while the doctor queue (doctorNotes in ['', null]) keeps listing it.
    // trim() sanitizes in place, so whitespace-only notes fail min: 1 and
    // the controller stores the trimmed note.
    body('note')
        .isString()
        .trim()
        .isLength({ min: 1, max: 2000 })
        .withMessage('note must be 1-2000 chars'),
    failOnInvalid,
];

const validateKey = [
    body('key').isString().isLength({ min: 1, max: 200 }),
    failOnInvalid,
];

const validateDeleteKey = [
    body('id').isMongoId().withMessage('id must be an ObjectId'),
    failOnInvalid,
];

const validateUpdatePatient = [
    body('id').isMongoId().withMessage('id must be an ObjectId'),
    // Same contract as review notes: trim in place so '' / '   ' fail
    // min: 1 instead of wiping the field, and stored value is trimmed.
    body('chronics')
        .optional()
        .isString()
        .trim()
        .isLength({ min: 1, max: 2000 })
        .withMessage('chronics must be 1-2000 chars'),
    body('Medications')
        .optional()
        .isString()
        .trim()
        .isLength({ min: 1, max: 2000 })
        .withMessage('Medications must be 1-2000 chars'),
    failOnInvalid,
];

const validateUpload = [
    body('file').isString().isBase64().withMessage('file must be base64'),
    body('filename').isString().isLength({ min: 1, max: 200 }),
    body('patientId').isMongoId().withMessage('patientId must be an ObjectId'),
    failOnInvalid,
];

module.exports = {
    objectIdQuery,
    optionalObjectIdQuery,
    validateSetPatient,
    validateReviewReport,
    validateKey,
    validateDeleteKey,
    validateUpdatePatient,
    validateUpload,
};
