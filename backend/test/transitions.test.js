// DB-backed transition tests against in-memory Mongo:
// auth signup/login/401, reviewreport idempotent move, duplicate signup 409.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const approute = require('../route.js');
const { patient, report, oldAgeHome } = require('../Schema.js');

let mongod;
let base;
let srv;
let store;

const jar = { cookie: '' };
const storeCookies = (res) => {
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) jar.cookie = setCookie.split(';')[0];
};
const post = (path, body) =>
    fetch(`${base}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(jar.cookie ? { Cookie: jar.cookie } : {}),
        },
        body: JSON.stringify(body),
    }).then(async (r) => {
        storeCookies(r);
        return { status: r.status, json: await r.json() };
    });
const get = (path) =>
    fetch(`${base}${path}`, {
        headers: jar.cookie ? { Cookie: jar.cookie } : {},
    }).then(async (r) => {
        storeCookies(r);
        return { status: r.status, json: await r.json().catch(() => null) };
    });

test.before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    const app = express();
    app.use(express.json({ limit: '20mb' }));
    // Use the real Mongo session store (not the default MemoryStore) so
    // session persistence is actually exercised: pre-#26, storing a raw
    // Mongoose ObjectId failed with "Unsupported BSON version" and the
    // login 200 succeeded while checksession returned null.
    store = new MongoDBStore({
        uri: mongod.getUri(),
        collection: 'testSessions',
    });
    app.use(
        session({
            secret: 'test-secret',
            resave: false,
            saveUninitialized: false,
            store,
        })
    );
    app.use('/en', approute);
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) =>
        res.status(500).json({ error: 'Internal server error' })
    );
    srv = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });
    base = `http://localhost:${srv.address().port}`;
});

test.after(async () => {
    await new Promise((resolve) => srv.close(resolve));
    // The session store holds its own MongoClient; close it or the
    // test runner hangs with the event loop kept alive.
    if (store && store.client) await store.client.close();
    await mongoose.disconnect();
    await mongod.stop();
});

test('signup -> login -> wrong password 401, session scoped', async () => {
    jar.cookie = '';
    const signup = await post('/en/signupcaretaker', {
        name: 'Test Home',
        email: 'home@example.com',
        password: 'password123',
    });
    assert.equal(signup.status, 201);
    assert.ok(signup.json.id);

    const dup = await post('/en/signupcaretaker', {
        name: 'Test Home 2',
        email: 'home@example.com',
        password: 'password123',
    });
    assert.equal(dup.status, 409);

    jar.cookie = '';
    const bad = await post('/en/logincaretaker', {
        email: 'home@example.com',
        password: 'wrongpassword',
    });
    assert.equal(bad.status, 401);
    assert.equal((await get('/en/checksession')).json, null);

    const good = await post('/en/logincaretaker', {
        email: 'home@example.com',
        password: 'password123',
    });
    assert.equal(good.status, 200);
    const session = await get('/en/checksession');
    assert.equal(session.json.type, 'Caretaker');
    // Regression for #26: the id must be stored as a string. A raw
    // Mongoose ObjectId (bson 7) makes connect-mongodb-session fail with
    // "Unsupported BSON version", so login 200s while the session is
    // never persisted and checksession returns null.
    assert.equal(typeof session.json.oldageid, 'string');
    assert.equal(
        session.json.oldageid,
        String((await oldAgeHome.findOne({ email: 'home@example.com' }))._id)
    );
});

test('reviewreport moves report once and updates the note', async () => {
    const home = await oldAgeHome.findOne({ email: 'home@example.com' });
    const p = await new patient({ name: 'Pat', DOB: new Date() }).save();
    home.patients = [p._id];
    await home.save();
    const r = await new report({
        patient: 'Pat',
        patientId: p._id,
        oldAgeHomeId: home._id,
    }).save();
    p.unverifiedreports = [r._id];
    await p.save();

    // reviewreport is doctor-only: sign up a doctor and link the home key
    jar.cookie = '';
    const dsignup = await post('/en/signupdoctor', {
        name: 'Doc',
        email: 'doc@example.com',
        password: 'password123',
    });
    assert.equal(dsignup.status, 201);
    const linked = await post('/en/addkey', { key: home.key });
    assert.equal(linked.json, 'success');

    const first = await post('/en/reviewreport', {
        id: String(r._id),
        note: 'Looks fine',
    });
    assert.equal(first.json, 'reviewed');

    const second = await post('/en/reviewreport', {
        id: String(r._id),
        note: 'Updated note',
    });
    assert.equal(second.json, 'reviewed');

    const after = await patient.findById(p._id);
    assert.deepEqual(
        after.verifiedreports.map(String),
        [String(r._id)]
    );
    assert.deepEqual(after.unverifiedreports, []);
    const reviewed = await report.findById(r._id);
    assert.equal(reviewed.doctorNotes, 'Updated note');
    // Regression for #30: the review must record who signed off, and
    // getreport must surface it (ReportCard renders "Reviewed by" from it).
    assert.equal(reviewed.doctor, 'Doc');
    assert.equal(String(reviewed.doctorId), String(dsignup.json.id));
    const fetched = await get(`/en/getreport?id=${String(r._id)}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.json.doctor, 'Doc');

    const unknown = await post('/en/reviewreport', {
        id: '000000000000000000000000',
        note: 'x',
    });
    assert.equal(unknown.status, 404);
});

test('caretaker can view a linked doctor (string session id vs Mixed array)', async () => {
    // Regression: with oldageid stored as a string, the caretaker branch
    // of getDoctorInfo must not rely on DB equality against
    // doctor.caretaker[].id (Mixed: may hold ObjectIds written pre-#26).
    const { doctor } = require('../Schema.js');
    const doc = await doctor.findOne({ email: 'doc@example.com' });
    assert.ok(doc);

    jar.cookie = '';
    const login = await post('/en/logincaretaker', {
        email: 'home@example.com',
        password: 'password123',
    });
    assert.equal(login.status, 200);

    const info = await get(`/en/getdoctorinfo?id=${String(doc._id)}`);
    assert.equal(info.status, 200);
    assert.equal(String(info.json._id), String(doc._id));
});

test('fresh reports (even legacy ones without doctorNotes) show in getreports', async () => {
    // New-style doc created without an explicit note, like the LLM pipeline.
    const home = await oldAgeHome.findOne({ email: 'home@example.com' });
    const fresh = await new report({
        patient: 'Pat',
        patientId: (await patient.findOne({ name: 'Pat' }))._id,
        oldAgeHomeId: home._id,
    }).save();
    // Legacy doc with the field entirely missing (pre-default).
    const legacyId = new mongoose.Types.ObjectId();
    await report.collection.insertOne({
        _id: legacyId,
        patient: 'Pat',
        patientId: (await patient.findOne({ name: 'Pat' }))._id,
        oldAgeHomeId: home._id,
    });
    const list = await get('/en/getreports');
    assert.equal(list.status, 200);
    const ids = list.json.map((r) => String(r._id));
    assert.ok(ids.includes(String(fresh._id)), 'fresh report visible');
    assert.ok(ids.includes(String(legacyId)), 'legacy report visible');
    assert.ok(
        list.json.every((r) => typeof r.disclaimer === 'string'),
        'disclaimer attached'
    );
});
