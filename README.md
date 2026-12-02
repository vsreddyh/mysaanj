# Saanjh Sahayak — Clinical Decision Support (prototype)

Cross-platform mobile app (Expo) to assist doctors in old-age homes:
caretakers create patients and upload lab-report PDFs; the backend extracts
health parameters with Gemini and generates summary, precautions, severity
(0–10), and specialist suggestions; doctors review and verify reports.

> Status: working prototype, last touched Aug 2024. Demo logins use fixed
> sessions in `backend/controllers/sessions.js`; they are disabled unless
> `DEMO_LOGIN=1` (or `NODE_ENV` is not `production`), and every data route is
> session-scoped to the caller's old-age home. There is still no real identity
> provider — do not expose publicly without implementing one.

## Architecture

```
Expo app ──► Express /en/* ──┬──► MongoDB (patients, reports, homes, doctors)
                              ├──► GridFS (report PDFs)
                              └──► Gemini 1.5-flash (parameter extraction + analysis)
```

- 18 endpoints under `/en` (`backend/route.js`): report CRUD, `POST /upload`,
  `POST /reviewreport`, sessions, `GET /getpdf`, `GET /count`.
- Two-stage LLM pipeline (`backend/controllers/LLM.js`): (1) `pdf-parse` →
  few-shot prompt → JSON health params; (2) patient context → analysis,
  precautions, severity, specialist. Reports land in `patient.unverifiedreports`;
  `reviewreport` moves them to verified on doctor sign-off.
- 11-screen native-stack navigator (`frontend/App.js`): Splash, Home, Caretaker,
  CreatePatient, Patient, NewReport, Doctor, Report, ReviewReport, PDF view.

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
(`frontend/api/client.js`, an axios instance). Its base URL comes from
`expo.extra.apiBaseUrl` in `frontend/app.json` (default
`http://localhost:3000`, which reaches a same-host backend only from the
iOS simulator or web). For an Android emulator use `http://10.0.2.2:3000`
(host loopback) or your LAN IP; for a physical device on your LAN, set it
to your machine's LAN IP, e.g. `"apiBaseUrl": "http://192.168.1.5:3000"`,
then restart with `npx expo start -c`. No screen hardcodes a host anymore —
if you find one, that is a bug.

> Device testing after this upgrade: `expo export` / `expo-doctor` only
> validate JS. Before running on a device, do a clean native rebuild and a
> fresh dev build, then start with a cleared cache:
> `npx expo prebuild --clean`, rebuild the dev client, `npx expo start -c`.
> A stale dev client or cached bundle fails at runtime even when the checks
> above pass.

Required env vars (see `backend/.env.example`):

- `MONGO_URL` — MongoDB URI used by Mongoose and GridFS/report storage.
- `GEMINI_API_KEY` — Google Gemini API key.
- `SESSION_KEY` — random secret for signing session cookies.
- `DEMO_LOGIN` — set to `1` to enable the prototype caretaker/doctor logins
  locally. Leave unset in production so those endpoints return 503.

`vercel.json` targets Vercel Node for the backend.
