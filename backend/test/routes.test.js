// Offline-capable route tests: auth guards (401s) and validation 400s.
// DB-backed transitions live in transitions.test.js (memory Mongo).
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const session = require('express-session');
const approute = require('../route.js');

function buildApp(stubSession) {
    const app = express();
    app.use(express.json({ limit: '20mb' }));
    app.use(
        session({
            secret: 'test-secret',
            resave: false,
            saveUninitialized: false,
        })
    );
    if (stubSession) {
        app.use((req, res, next) => {
            req.session.type = stubSession.type;
            req.session.oldageid = stubSession.oldageid;
            req.session.name = stubSession.name;
            next();
        });
    }
    app.use('/en', approute);
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err && (err.status === 413 || err.type === 'entity.too.large')) {
            return res.status(413).json({ error: 'Payload too large' });
        }
        return res.status(500).json({ error: 'Internal server error' });
    });
    return app;
}

async function start(app) {
    const srv = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });
    const base = `http://localhost:${srv.address().port}`;
    return {
        base,
        stop: () => new Promise((resolve) => srv.close(resolve)),
    };
}

const post = (base, path, body, cookie) =>
    fetch(`${base}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
    }).then(async (r) => ({ status: r.status, json: await r.json() }));

const get = (base, path, cookie) =>
    fetch(`${base}${path}`, {
        headers: cookie ? { Cookie: cookie } : {},
    }).then(async (r) => ({
        status: r.status,
        json: await r.json().catch(() => null),
    }));

test('protected routes 401 without a session', async () => {
    const { base, stop } = await start(buildApp(null));
    try {
        assert.equal((await get(base, '/en/getpatients')).status, 401);
        assert.equal((await get(base, '/en/getreport?id=abc')).status, 401);
        assert.equal(
            (await post(base, '/en/reviewreport', {})).status,
            401
        );
    } finally {
        await stop();
    }
});

test('validation rejects bad input before touching the DB', async () => {
    const stub = {
        type: 'Caretaker',
        oldageid: '6687cc90dfb46fdd2abb5006',
        name: 'Test Home',
    };
    const { base, stop } = await start(buildApp(stub));
    try {
        const badPatient = await post(base, '/en/setPatient', {
            name: '',
            DOB: 'garbage',
        });
        assert.equal(badPatient.status, 400);
        assert.deepEqual(badPatient.json.details.sort(), ['DOB', 'name']);

        const badId = await get(base, '/en/getpatient?id=not-an-id');
        assert.equal(badId.status, 400);

        const badReview = await post(base, '/en/reviewreport', {
            id: 'nope',
            note: 'x'.repeat(3000),
        });
        assert.equal(badReview.status, 400);
        assert.ok(badReview.json.details.includes('id'));

        // Regression for #31: empty/missing/whitespace-only notes must be
        // rejected - an empty note verifies the report with no medical
        // advice while the queue keeps listing it.
        const validId = '6687cc90dfb46fdd2abb5006';
        for (const body of [
            { id: validId, note: '' },
            { id: validId, note: '   ' },
            { id: validId },
        ]) {
            const r = await post(base, '/en/reviewreport', body);
            assert.equal(r.status, 400);
            assert.ok(r.json.details.includes('note'));
        }

        const badUpload = await post(base, '/en/upload', {
            file: '!!!not-base64!!!',
            filename: '',
            patientId: 'nope',
        });
        assert.equal(badUpload.status, 400);
    } finally {
        await stop();
    }
});
