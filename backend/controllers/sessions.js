const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { oldAgeHome, doctor } = require('../Schema.js');
const { logError } = require('../logger.js');

const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;

const isEmail = (value) =>
    typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Session stores must BSON/JSON-serialize values: Mongoose ObjectIds
// come from bson 7 while connect-mongodb-session writes with bson 6,
// so a raw ObjectId fails with "Unsupported BSON version" and the login
// response succeeds while the session is never persisted. Store the id
// as a string. Top-level `{ _id: oldageid }` queries are fine (Mongoose
// casts String -> ObjectId) and JS comparisons use String(); embedded
// Mixed-array fields (e.g. doctor.caretaker[].id) must not be queried by
// DB equality - compare in JS instead.
const startSession = (req, { id, name, type }) =>
    new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
            if (error) return reject(error);
            req.session.oldageid = String(id);
            req.session.name = name;
            req.session.type = type;
            resolve();
        });
    });

const signupcaretaker = async (req, res) => {
    try {
        const { name, email, password, address, contact } = req.body || {};
        if (
            !name ||
            !isEmail(email) ||
            typeof password !== 'string' ||
            password.length < MIN_PASSWORD_LENGTH
        ) {
            return res.status(400).json({
                error: 'Name, valid email and password (min 8 chars) required',
            });
        }
        if (
            (address !== undefined &&
                (typeof address !== 'string' || address.length > 500)) ||
            (contact !== undefined &&
                (typeof contact !== 'string' || contact.length > 20))
        ) {
            return res.status(400).json({ error: 'Invalid address/contact' });
        }
        const existing = await oldAgeHome.findOne({
            email: email.toLowerCase(),
        });
        if (existing) {
            return res
                .status(409)
                .json({ error: 'Email already registered' });
        }
        const hash = await bcrypt.hash(password, SALT_ROUNDS);
        const home = await new oldAgeHome({
            name,
            email: email.toLowerCase(),
            password: hash,
            address,
            contact,
            // Doctors link homes via this key (POST /en/addkey); without
            // one the sidebar shows a blank key and linking can never match.
            key: crypto.randomBytes(4).toString('hex').toUpperCase(),
            doctors: [],
            patients: [],
        }).save();
        await startSession(req, {
            id: home._id,
            name: home.name,
            type: 'Caretaker',
        });
        res.status(201).json({
            id: home._id,
            name: home.name,
            type: 'Caretaker',
        });
    } catch (e) {
        if (e?.code === 11000) {
            return res
                .status(409)
                .json({ error: 'Email already registered' });
        }
        logError(req, e);
        res.status(500).json({ error: 'Signup failed' });
    }
};

const logincaretaker = async (req, res) => {
    try {
        const { email, password } = req.body || {};
        // Deliberately 401 (not 400/404) on every credential failure so
        // callers cannot tell unknown emails apart from wrong passwords.
        if (!isEmail(email) || typeof password !== 'string') {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const home = await oldAgeHome.findOne({
            email: email.toLowerCase(),
        });
        if (
            !home ||
            !home.password ||
            !(await bcrypt.compare(password, home.password))
        ) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        await startSession(req, {
            id: home._id,
            name: home.name,
            type: 'Caretaker',
        });
        res.json({ id: home._id, name: home.name, type: 'Caretaker' });
    } catch (e) {
        logError(req, e);
        res.status(500).json({ error: 'Login failed' });
    }
};

const signupdoctor = async (req, res) => {
    try {
        const { name, email, password } = req.body || {};
        if (
            !name ||
            !isEmail(email) ||
            typeof password !== 'string' ||
            password.length < MIN_PASSWORD_LENGTH
        ) {
            return res.status(400).json({
                error: 'Name, valid email and password (min 8 chars) required',
            });
        }
        const existing = await doctor.findOne({
            email: email.toLowerCase(),
        });
        if (existing) {
            return res
                .status(409)
                .json({ error: 'Email already registered' });
        }
        const hash = await bcrypt.hash(password, SALT_ROUNDS);
        const doc = await new doctor({
            name,
            email: email.toLowerCase(),
            password: hash,
            caretaker: [],
        }).save();
        await startSession(req, {
            id: doc._id,
            name: doc.name,
            type: 'Doctor',
        });
        res.status(201).json({ id: doc._id, name: doc.name, type: 'Doctor' });
    } catch (e) {
        if (e?.code === 11000) {
            return res
                .status(409)
                .json({ error: 'Email already registered' });
        }
        logError(req, e);
        res.status(500).json({ error: 'Signup failed' });
    }
};

const logindoctor = async (req, res) => {
    try {
        const { email, password } = req.body || {};
        // Same anti-enumeration 401 as caretaker login (see above).
        if (!isEmail(email) || typeof password !== 'string') {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const doc = await doctor.findOne({ email: email.toLowerCase() });
        if (
            !doc ||
            !doc.password ||
            !(await bcrypt.compare(password, doc.password))
        ) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        await startSession(req, {
            id: doc._id,
            name: doc.name,
            type: 'Doctor',
        });
        res.json({ id: doc._id, name: doc.name, type: 'Doctor' });
    } catch (e) {
        logError(req, e);
        res.status(500).json({ error: 'Login failed' });
    }
};

const checksession = (req, res) => {
    try {
        if (req.session.type) {
            res.json({
                oldageid: req.session.oldageid,
                name: req.session.name,
                type: req.session.type,
            });
        } else {
            res.json(null);
        }
    } catch (e) {
        logError(req, e);
        res.status(500).json({ error: 'Failed to check session' });
    }
};
const deletesession = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            logError(req, err);
            return res.status(500).json({ error: 'Logout failed' });
        }
        res.json(true);
    });
};
module.exports = {
    signupcaretaker,
    signupdoctor,
    logincaretaker,
    checksession,
    deletesession,
    logindoctor,
};
