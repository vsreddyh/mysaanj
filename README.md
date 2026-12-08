# Saanjh Sahayak — Clinical Decision Support (prototype)

Cross-platform mobile app (Expo) to assist doctors in old-age homes:
caretakers create patients and upload lab-report PDFs; the backend extracts
health parameters with Gemini and generates summary, precautions, severity
(0–10), and specialist suggestions; doctors review and verify reports.

> Status: working prototype. Authentication is email + bcrypt-hashed
> password (caretaker and doctor signup/login under `/en`); every data
> route is session-scoped to the caller's old-age home. There is still no
> third-party identity provider — do not expose publicly without hardening
> (rate limits, HTTPS, secret rotation).

## Architecture

```
Expo app ──► Express /en/* ──┬──► MongoDB (patients, reports, homes, doctors)
                              ├──► GridFS (report PDFs)
                              └──► Gemini 3.8-flash (parameter extraction + analysis)
```

- 20 endpoints under `/en` (`backend/route.js`): auth (signup/login ×2),
  report CRUD, `POST /upload`, `POST /reviewreport`, sessions,
  `GET /getpdf`, public `GET /count`.
- Two-stage LLM pipeline (`backend/controllers/LLM.js`): (1) `pdf-parse` →
  few-shot prompt → JSON health params; (2) patient context → analysis,
  precautions, severity, specialist. Reports land in `patient.unverifiedreports`;
  `reviewreport` moves them to verified on doctor sign-off.
- 12-screen native-stack navigator (`frontend/App.js`, names as registered):
  `SplashScreen`, `Home`, `Login`, `Signup`, `Caretaker`, `CreatePatient`,
  `Patient`, `NewReport`, `Doctor`, `Report`, `DReport` (review),
  `Pdf`. Protected screens redirect logged-out users to Home via
  `useRequireSession` (deep links to them without params/session land on
  Home or an error view, never a blank screen). The app scheme is `mysaanj`
  (`frontend/app.json`), matching the `mysaanj://` prefix in
  `frontend/App.js` — e.g. `mysaanj://home` opens Home; other routes follow
  the linking config there.

## Setup

Requires Node 22.13+ (`node --version`). The frontend (Expo 58) needs
`^22.13.0 || ^24.3.0 || ^26.0.0 || >=27.0.0`; the backend needs
`^20.19.0 || >=22.3.0` (see `engines` in each `package.json`).

```bash
# Backend
cd backend && npm install
cp .env.example .env        # fill in real values; .env is gitignored
npm start

# Frontend (point it at your backend host first — see Backend URL below)
cd frontend && npm install && npx expo start
```

### Backend URL

The app talks to the backend through one central client
(`frontend/api/client.js`, an axios instance with `withCredentials`, so the
session cookie is sent on web too). Its base URL comes from
`expo.extra.apiBaseUrl` in `frontend/app.json` (default
`http://localhost:3000`, which reaches a same-host backend only from the
iOS simulator or web). For an Android emulator use `http://10.0.2.2:3000`
(host loopback) or your LAN IP; for a physical device on your LAN, set it
to your machine's LAN IP, e.g. `"apiBaseUrl": "http://192.168.1.5:3000"`,
then restart with `npx expo start -c`. No screen hardcodes a host anymore —
if you find one, that is a bug.

Browser cross-origin use additionally needs the backend's `CORS_ORIGIN`
(allowlist) and matching `COOKIE_SAMESITE` (see `backend/.env.example`);
native apps are unaffected by CORS. Note `SameSite=None` is rejected by
browsers without `Secure`, so cross-site web login only works over HTTPS
(`NODE_ENV=production`); on local plain `http`, use a same-origin setup
(e.g. serve web from the backend host) or test on native. `GET /count`
is the only public *data* route; the auth/session endpoints (`signup*`,
`login*`, `checksession`, `deletesession`) are public by design (see
`route.js`) — everything else under `/en` requires a session.

### Doctor key flow

A newly signed-up doctor sees an empty Doctor screen until a caretaker
shares their home key: tap `+`, enter the key from the caretaker's sidebar
(`Key:- ...`). Only then do `getreports` and reviews resolve.

### Supported end-to-end flow

1. Caretaker signs up (`Signup` screen) -> lands on `Caretaker`.
2. `+` -> `CreatePatient` -> patient appears in the list.
3. `NewReport` -> pick a lab PDF -> `Submit` -> report lands in
   `unverifiedreports` (extraction + analysis run server-side). A PDF the
   model judges non-medical creates nothing (server returns `false`) —
   pick a real lab report, or the PDF view has nothing to show.
4. Doctor signs up, adds the home key (`+` -> key from the caretaker's
   sidebar), opens the report (`DReport`), writes a note, submits ->
   report moves to `verifiedreports`.
5. Both roles view the PDF from the report screens.

Backend versions: see `backend/package.json` (`engines` pins the Node
floor). Frontend: Expo SDK 58 / React 19 / RN 0.88 (see
`frontend/package.json`). Automated checks: `cd backend && npm ci && npm test`
(node:test, in-memory Mongo - auth, validation, review transition) and
`cd frontend && npm ci && npm test` (node:test UI guards - Tamagui/API/focus rules,
no emulator; `npm ci` first - the parse guard needs the explicit babel devDeps);
CI runs backend tests + frontend UI guard tests +
`expo-doctor` on every PR. Signup
generates a random key for new homes; homes created before this change
have none — set one manually in MongoDB for them or they can never be
linked.

> Device testing after this upgrade: `expo export` / `expo-doctor` only
> validate JS. Before running on a device, do a clean native rebuild and a
> fresh dev build, then start with a cleared cache:
> `npx expo prebuild --clean`, rebuild the dev client, `npx expo start -c`.
> A stale dev client or cached bundle fails at runtime even when the checks
> above pass. Note the app identity changed (`com.anonymous.frontend` ->
> `com.saanjhsahayak.app`): existing installs do NOT upgrade — uninstall
> the old `com.anonymous.frontend` build first, or you will end up with two
> launcher icons and may test the old binary by mistake (it has no `mysaanj`
> scheme, so deep links fail there).

### API hardening

- Routes that take user input validate it (`backend/validate.js`, 400
  with field names only — values are never echoed). Paramless reads
  (`/count`, `/getreports`, `/getpatients`) and the auth/session
  endpoints (already field-checked in `sessions.js`) carry no validator.
- Auth + upload are rate-limited (in-memory store, single instance).
- Errors are logged as `{ts, method, path, name, code, statusCode}` — never
  messages or bodies, since driver messages can embed field values.
- `phone` and home `contact` are stored as strings (Number drops
  leading zeros at signup); pre-existing numeric values still read fine.
  Patient phone comes from the home's contact (the form has no phone
  field); client-sent `phone` is not consumed.

Required env vars (see `backend/.env.example`):

- `MONGO_URL` — MongoDB URI used by Mongoose and GridFS/report storage.
- `GEMINI_API_KEY` — Google Gemini API key.
- `SESSION_KEY` — random secret for signing session cookies.
- `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `GEMINI_STAGE_TIMEOUT_MS`,
  `UPLOAD_TOTAL_TIMEOUT_MS` — optional model policy for the report
  pipeline (see `backend/.env.example`): pinned primary,
  comma-separated fallbacks tried on rate-limit/overload/server
  errors, per-stage LLM budget (default 90 s), and a total upload
  budget (default 150 s, hard ceiling) covering PDF parsing + LLM
  attempts that the app's 180 s submit timeout always outlives, so a
  late fallback success is still observed. Only
  model-call failures fail over — parse and persistence errors fail
  fast with their own mappings.

### Hosting

The backend is stateful (express-session + Mongo session store, GridFS
streaming, ~minute-long LLM calls, 20 MB bodies) and does not fit
serverless functions — the old `vercel.json` was removed. Run it on a
long-lived host (Render / Fly / a VM) with `cd backend && npm start`,
behind HTTPS, with `NODE_ENV=production`, `SESSION_KEY`, `MONGO_URL`,
`GEMINI_API_KEY`, and `PORT` set (see `backend/.env.example`).
`CORS_ORIGIN` is only needed for cross-site browser use (native apps
ignore CORS); `COOKIE_SAMESITE` stays `lax` unless serving cross-site
over HTTPS, where browsers require `None` + `Secure` (local plain `http`
cross-site login will bounce to Home). `JSON_BODY_LIMIT` caps uploads
(default 20 MB).
