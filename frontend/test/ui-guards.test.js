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
//   `Sheet.Container` + `Sheet.Background` (+ `ScrollView`), or the sheet
//   red-screens on open.
// - A `useCallback` below an early `return null` changes the hook count
//   between renders and redboxes the screen on session state flips.
// - `lineHeight` on the single-line search `Input` hides typed text on
//   Android (value is set, filtering runs, nothing paints).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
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
    const offenders = files.filter((f) => /press=\{\{/.test(read(f)));
    assert.deepEqual(
        offenders.map(rel),
        [],
        'bare press={{...}} is ignored by Tamagui - use pressStyle'
    );
});

test("no transition='key' props (animation keys go via animation=)", () => {
    const offenders = files.filter((f) => /transition='[^']*'/.test(read(f)));
    assert.deepEqual(
        offenders.map(rel),
        [],
        "string transition='...' wires no animation driver - use animation="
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

test('drawer render callbacks are hooked above the session early-return', () => {
    for (const screen of ['Caretaker.jsx', 'Doctor.jsx', 'Patient.jsx']) {
        const matches = files.filter((f) => f.endsWith(`screens/${screen}`));
        assert.equal(matches.length, 1, `expected one ${screen}`);
        const src = read(matches[0]);
        const hookAt = src.indexOf('renderNavView = useCallback');
        const guardAt = src.indexOf('if (!ready) return null');
        assert.ok(hookAt !== -1, `${screen} must memoize renderNavigationView`);
        assert.ok(
            hookAt < guardAt,
            `${screen}: useCallback below the early return changes the hook count between renders`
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
    const pill = src.slice(src.indexOf('export function SearchPill'));
    assert.ok(pill.length > 0, 'SearchPill must exist');
    assert.ok(
        !/lineHeight/.test(pill),
        'lineHeight on the single-line search Input paints an empty box on Android'
    );
});
