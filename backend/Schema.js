const { ObjectId } = require('mongodb');
const mongoose = require('mongoose');
patientSchema = new mongoose.Schema({
    patientID: Number,
    name: String,
    DOB: Date,
    gender: String,
    chronics: String, //Chronical diseases like diabetes,BP
    Medications: String,
    // String on purpose: Number drops leading zeros. Pre-#17 docs may
    // hold numeric phones; reads still work, new writes are strings.
    phone: String,
    weight: Number,
    bloodGroup: String,
    verifiedreports: Array,
    unverifiedreports: Array,
});
oldAgeHomeSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String, // bcrypt hash - never plaintext
    doctors: Array,
    key: String,
    patients: Array,
    address: String,
    // String like patient.phone: Number drops leading zeros at signup.
    contact: String,
});
reportSchema = new mongoose.Schema({
    patient: String,
    patientId: ObjectId,
    doctor: String,
    // Who signed off: display name plus the stable doctor id (names can
    // change; old reports pre-#30 have neither).
    doctorId: ObjectId,
    oldAgeHomeName:String,
    oldAgeHomeId:ObjectId,
    file: ObjectId,
    dateOfReport: Date,
    valuesFromReport: Object,
    precautions: Array,
    severity: Number,
    summary: String,
    specialistReq: String,
    possibleDiseases: Array,
    doctorNotes: { type: String, default: '' }, //prescribtion
    periodicAnalysis: String,
});

doctorSchema = new mongoose.Schema({
    name: String,
    email: { type: String, unique: true },
    password: String, // bcrypt hash - never plaintext
    caretaker: Array,
});

const patient = mongoose.model('patient', patientSchema);
const report = mongoose.model('report', reportSchema);
const oldAgeHome = mongoose.model('oldAgeHome', oldAgeHomeSchema);
const doctor = mongoose.model('doctor', doctorSchema);

module.exports = { patient, report, oldAgeHome, doctor };
