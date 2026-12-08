// Static UI guards for the Tamagui frontend. These run in CI with plain
// node (no emulator, no new dependencies) and encode regressions that
// were each found the hard way on-device or in review:
//
// - `press={{...}}` is not a Tamagui prop (it is silently ignored); the
//   press feedback API is `pressStyle`. A bare `press` prop means dead UI.
// - `transition='<key>'` does not select an animation driver key; animation
//   keys are selected via the `animation` prop. A string transition is dead.
// - A bare Tamagui `Button` paints the themed `$background` fill, which
//   breaks transparent row/link/icon wrappers (search clear-X, accordion
//   toggles, ghost links). Row wrappers must opt out explicitly.
// - Tamagui v3 `Sheet` has no `Sheet.Frame` (v1/v2 API): content needs
//   `Sheet.Container` + `Sheet.Background` (+ `ScrollView`). A stale
//   `Sheet.Frame` red-screens on open; missing `Background`/`ScrollView`
//   degrades to unstyled content and broken drag gestures.
// - A `useCallback` below an early `return null` changes the hook count
//   between renders and redboxes the screen on session state flips.
// - `lineHeight` on the single-line search `Input` hides typed text on
//   Android (value is set, filtering runs, nothing paints).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function walk(dir, out = []) {    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (full.includes('node_modules')) continue;
        if (entry.isDirectory()) walk(full, out);
        else if (entry.name.endsWith('.jsx')) out.push(full);
    }
    return out;
}

const files = walk(ROOT);
assert.ok(
    files.length > 10,
    `expected to find the frontend screens, found ${files.length} jsx files`
);
const rel = (f) => path.relative(ROOT, f);
const read = (f) => fs.readFileSync(f, 'utf8');

test('no press={{ props (Tamagui press feedback is pressStyle)', () => {
    // Allow spacing/newlines between tokens: press = {{ ... }}.
    const offenders = files.filter((f) =>
        /press\s*=\s*\{\{/.test(read(f))
    );
    assert.deepEqual(
        offenders.map(rel),
        [],
        'bare press={{...}} is ignored by Tamagui - use pressStyle'
    );
});

test("no transition key props (animation keys go via animation=)", () => {
    // Any quote/brace style: the prop never wires an animation driver key.
    const offenders = files.filter((f) =>
        /transition=("[^"]*"|'[^']*'|\{[^}]*\})/.test(read(f))
    );
    assert.deepEqual(
        offenders.map(rel),
        [],
        "transition=... wires no animation driver - use animation="
    );
});

test('no bare Button without an explicit chrome opt-out', () => {
    // A Button opening tag can span lines and contain `=>`, which also
    // contains `>`, so mask arrows before matching the tag extent.
    const bad = [];
    for (const f of files) {
        const src = read(f).split('=>').join('__ARROW__');
        const re = /<Button(?![^>]*backgroundColor)(?![^>]*chromeless)(?![^>]*unstyled)(?![^>]*variant=)[^>]*>/g;
        let m;
        while ((m = re.exec(src))) {
            const line = src.slice(0, m.index).split('\n').length;
            bad.push(`${rel(f)}:${line}`);
        }
    }
    assert.deepEqual(
        bad,
        [],
        'bare Button paints the themed $background fill - row/link/icon wrappers need backgroundColor/chromeless'
    );
});

test('addkey sheet uses the Tamagui v3 anatomy', () => {
    const src = read(path.join(ROOT, 'components', 'addkey.jsx'));
    assert.ok(!src.includes('Sheet.Frame'), 'Sheet.Frame does not exist in v3');
    for (const part of ['Sheet.Container', 'Sheet.Background', 'Sheet.ScrollView']) {
        assert.ok(src.includes(part), `addkey sheet must render ${part}`);
    }
});

test('drawer render callbacks are hooked above every session early-return', () => {
    // Every TOP-LEVEL hook call must precede every TOP-LEVEL conditional
    // return, or the hook count changes between renders and the screen
    // redboxes. (Nested `if...return` inside callbacks/fetchers is fine
    // and ignored: only 4-space-indented component-body lines count.)
    for (const screen of ['Caretaker.jsx', 'Doctor.jsx', 'Patient.jsx']) {
        const matches = files.filter((f) => f.endsWith(`screens/${screen}`));
        assert.equal(matches.length, 1, `expected one ${screen}`);
        const lines = read(matches[0]).split('\n');
        const top = lines.filter((ln) => /^    \S/.test(ln));
        const hookLines = top.filter((ln) => /\buse[A-Z]\w*\(/.test(ln));
        const returnLines = top.filter((ln) => /\bif\s*\(.*\)\s*return\b/.test(ln));
        assert.ok(hookLines.length > 0, `${screen} must use hooks`);
        assert.ok(returnLines.length > 0, `${screen} must have a session guard`);
        const lastHook = top.lastIndexOf(hookLines[hookLines.length - 1]);
        const firstReturn = top.indexOf(returnLines[0]);
        assert.ok(
            lastHook < firstReturn,
            `${screen}: a hook below a conditional return changes the hook count between renders`
        );
    }
});

test('report and patient cards refetch on focus, not just mount', () => {
    // Cards stay mounted underneath the detail screens; without an
    // isFocused dep they serve stale docs after server-side changes.
    const reportCard = read(
        path.join(ROOT, 'components', 'ReportCard.jsx')
    );
    assert.ok(
        /useIsFocused\(\)/.test(reportCard),
        'ReportCard must subscribe to focus'
    );
    assert.ok(
        /\[reportid,\s*isFocused\]/.test(reportCard),
        'ReportCard fetch effect must depend on isFocused'
    );
    const patientCard = read(
        path.join(ROOT, 'components', 'PatientCard.jsx')
    );
    assert.ok(
        /useIsFocused\(\)/.test(patientCard),
        'PatientCard must subscribe to focus'
    );
    assert.ok(
        /\[patientinfo,\s*initialInfo,\s*isFocused\]/.test(patientCard),
        'PatientCard fetch effect must depend on isFocused'
    );
});

test('search pill input sets no lineHeight (hides typed text on Android)', () => {
    const src = read(path.join(ROOT, 'components', 'Searchbar1.jsx'));
    // Bound the slice to the SearchPill component: a lineHeight on some
    // later, unrelated Text must not fail this test.
    const start = src.indexOf('export function SearchPill');
    const end = src.indexOf('export default function Searchbar1');
    assert.ok(start !== -1 && end > start, 'SearchPill must exist');
    const pill = src.slice(start, end);
    assert.ok(
        !/lineHeight/.test(pill),
        'lineHeight on the single-line search Input paints an empty box on Android'
    );
});

test('caretaker bulk fetch (the initialInfo freshness source) watches focus', () => {
    // PatientCard with initialInfo re-applies parent data on focus; real
    // freshness on that path comes from this bulk fetch, so it must
    // refetch on focus too.
    const src = read(path.join(ROOT, 'screens', 'Caretaker.jsx'));
    assert.ok(
        /isFocused/.test(src),
        'Caretaker cards fetch must watch focus'
    );
});

test('every frontend module parses (catches edit typos before Metro does)', () => {
    // Metro only fails at runtime on the device; a duplicated brace like
    // `if (x) { if (x) {` once shipped to the emulator red-screened the
    // whole app. Parse everything here instead.
    let babel;
    let preset;
    try {
        babel = require('@babel/core');
        preset = require('babel-preset-expo');
    } catch {
        console.log('skip: @babel/core not installed');
        return;
    }
    const failures = [];
    for (const f of files) {
        if (!/\.(jsx|js)$/.test(f)) continue;
        try {
            babel.transformSync(fs.readFileSync(f, 'utf8'), {
                presets: [preset],
                filename: f,
            });
        } catch (error) {
            failures.push(`${rel(f)}: ${String(error.message).split('\n')[0]}`);
        }
    }
    assert.deepEqual(failures, [], 'unparseable frontend modules');
});
