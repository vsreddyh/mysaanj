const mongoose = require('mongoose');
const express = require('express');
const app = express();
const cors = require('cors');
const bodyParser = require('body-parser');
const approute = require('./route');
const session = require('express-session');
var MongoDBStore = require('connect-mongodb-session')(session);
const { logError } = require('./logger');
require('dotenv').config();

const port = process.env.PORT||3000;
const isProduction = process.env.NODE_ENV === 'production';

// Uploads arrive as base64 JSON, so the default 100 KB cap would 413 real
// PDFs before they reach the route. Overridable via JSON_BODY_LIMIT.
const jsonLimit = process.env.JSON_BODY_LIMIT || '20mb';
app.use(express.json({ limit: jsonLimit }));
const corsOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
// Credentialed requests need an explicit origin allowlist; with no
// CORS_ORIGIN set, browsers cannot use the API cross-origin (native
// apps are unaffected by CORS). See README Backend URL.
app.use(cors({ origin: corsOrigins.length > 0 ? corsOrigins : false, credentials: true }));
app.use(bodyParser.json({ limit: jsonLimit }));
app.use(bodyParser.urlencoded({ limit: jsonLimit, extended: true }));
const uri = process.env.MONGO_URL;
var store = new MongoDBStore({
    uri: uri,
    collection: 'mySessions',
    ttl: 14 * 24 * 60 * 60
});
app.set("trust proxy", 1);
app.use(
    session({
        secret: process.env.SESSION_KEY,
        resave: false,
        store: store,
        saveUninitialized: false,
        // Renew the expiry on every authenticated response.
        rolling: true,
        cookie: {
            httpOnly: true,
            secure: isProduction,
            // Cross-site web clients need sameSite 'none' + Secure + an
            // explicit CORS_ORIGIN; default 'lax' only covers same-site.
            sameSite: process.env.COOKIE_SAMESITE || 'lax',
            maxAge: 14 * 24 * 60 * 60 * 1000, //14 days
        },
    })
);
app.get('/', (req, res) => {
    res.json('Hello World!');
});
app.get('/welcome', (req, res) => {
    res.json('Hell');
});
app.use('/en', approute);

// Central error handler: JSON 413s for oversized bodies; coded errors keep
// their status and public message; everything else is a generic 500.
// Logging is structured and PII-free (see logger.js) - never log req.body.
app.use((err, req, res, next) => {
    if (err && (err.status === 413 || err.type === 'entity.too.large')) {
        return res.status(413).json({ error: 'Payload too large' });
    }
    logError(req, err);
    if (err && Number.isInteger(err.statusCode)) {
        if (err.statusCode >= 500) {
            return res.status(err.statusCode).json({
                error: err.publicMessage || 'Internal server error',
            });
        }
        return res
            .status(err.statusCode)
            .json({ error: err.publicMessage || 'Request failed' });
    }
    return res.status(500).json({ error: 'Internal server error' });
});

// Fail fast when Mongo is unreachable: every route borrows this single
// shared connection (see getDb in controllers/LLM.js).
mongoose
    .connect(uri)
    .then(() => {
        app.listen(port, () => {
            console.log(`Example app listening at http://localhost:${port}`);
        });
    })
    .catch((error) => {
        console.error('Failed to connect to MongoDB, exiting', error);
        process.exit(1);
    });
