// Static UI guards for the Tamagui frontend. These run in CI with plain
// node (no emulator). All guards are dependency-free node:test except the
// parse guard, which needs @babel/core + babel-preset-expo (already
// explicit devDependencies — run `npm ci` first). They encode regressions
// that were each found the hard way on-device or in review:
//
// - Any `press=...` is not a Tamagui prop (it is silently ignored); the
//   press feedback API is `pressStyle`. A bare `press` prop means dead UI.
// - `transition='<key>'` does not select an animation driver key; animation
//   keys are selected via the `animation` prop. A string transition is dead.
// - A bare Tamagui `Button` (no chrome props at all) paints the default
//   fill, which breaks transparent row/link/icon wrappers (search clear-X,
//   accordion toggles, ghost links). Row wrappers must pass an explicit
//   chrome prop. Values are deliberate choices the guard does not judge:
//   background="$background" is explicit, not accidental.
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

function walk(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (full.includes('node_modules')) continue;
        if (entry.isDirectory()) {
            // The guards describe the very patterns they forbid, so never
            // scan themselves.
            if (entry.name === 'test') continue;
            walk(full, out);
        } else if (/\.(jsx|js|ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
}

const files = walk(ROOT);
assert.ok(
    files.length > 10,
    `expected to find the frontend screens, found ${files.length} modules`
);
const rel = (f) => path.relative(ROOT, f);
const read = (f) => fs.readFileSync(f, 'utf8');
// Single-pass tokenizer. `code` has comments stripped but strings kept
// (fetch needles like '/en/getreports' live in strings); `bare` additionally
// blanks string contents. Blanking is strictly length-preserving (spaces,
// newlines kept), so `code` and `bare` share indices and line numbers:
// chunk boundaries found in one apply to the other. Either way prose —
// comments AND hint strings — can neither fail nor satisfy a structural
// check.
function scan(src) {
    let code = '';
    let bare = '';
    let i = 0;
    const n = src.length;
    // frames: { q } with q the string quote or null; tmpl frames track the
    // ${...} they belong to so its code (and nested strings) survives.
    const stack = [{ q: null, tmpl: false, braces: 0 }];
    while (i < n) {
        const ch = src[i];
        const st = stack[stack.length - 1];
        if (st.q) {
            // Template interpolation opener switches back to code mode.
            if (st.q === '`' && ch === '$' && src[i + 1] === '{') {
                code += '${';
                bare += '${';
                stack.push({ q: null, tmpl: true, braces: 0 });
                i += 2;
                continue;
            }
            code += ch;
            if (ch === '\n') {
                bare += '\n';
                i++;
                continue;
            }
            if (ch === '\\' && i + 1 < n) {
                const nx = src[i + 1];
                code += nx;
                bare += nx === '\n' ? ' \n' : '  ';
                i += 2;
                continue;
            }
            // One source char in, one bare char out (blanked string content).
            bare += ' ';
            if (ch === st.q) stack.pop();
            i++;
            continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
            code += ch;
            bare += ' ';
            stack.push({ q: ch, tmpl: false, braces: 0 });
            i++;
            continue;
        }
        if (ch === '/' && src[i + 1] === '/') {
            while (i < n && src[i] !== '\n') i++;
            continue;
        }
        if (ch === '/' && src[i + 1] === '*') {
            i += 2;
            while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
                if (src[i] === '\n') {
                    code += '\n';
                    bare += '\n';
                }
                i++;
            }
            i += 2;
            continue;
        }
        if (ch === '{' && st.tmpl) st.braces++;
        if (ch === '}' && st.tmpl) {
            if (st.braces > 0) {
                st.braces--;
            } else {
                code += ch;
                bare += ch;
                stack.pop();
                i++;
                continue;
            }
        }
        code += ch;
        bare += ch;
        i++;
    }
    return { code, bare };
}
const codeOf = (f) => scan(read(f)).code;
const bareOf = (f) => scan(read(f)).bare;

// The effect's own dep array is the LAST [...] in its chunk; nested-hook
// arrays earlier in the chunk must not be misattributed to the effect.
function lastDeps(chunk) {
    const all = [...chunk.matchAll(/\},\s*\[([^\]]*)\]\)/g)];
    const last = all[all.length - 1];
    return last
        ? { deps: last[1].split(',').map((d) => d.trim()), index: last.index }
        : null;
}

// Comment- and string-free lines: prose in either form can neither
// satisfy nor break a structural check. Newlines are preserved, so line
// numbers and indentation hold.
function codeLines(s) {
    return scan(s).bare.split('\n');
}

// useEffect chunks as aligned {code, bare} pairs: split points are found
// in `bare` (a hint string can never open a phantom chunk) and sliced at
// the same offsets in `code` (identical lengths by construction), so
// string-literal needles like '/en/getpatients' still match their effect.
function effectChunks(src) {
    const { code, bare } = scan(src);
    const starts = [];
    const re = /useEffect\s*\(/g;
    let m;
    while ((m = re.exec(bare))) starts.push(m.index);
    return starts.map((s, k) => {
        const e = k + 1 < starts.length ? starts[k + 1] : undefined;
        return { code: code.slice(s, e), bare: bare.slice(s, e) };
    });
}

// True only for a top-level early return on !isFocused in the head slice:
// the guard sits at the effect body's own indent (first statement level),
// so a comment or nested-function guard with the same text does not count.
// Indent is read off the slice, so this holds for any file base indent.
function topGuarded(head, token = '!isFocused') {
    const lines = codeLines(head);
    const second = lines.findIndex((ln, idx) => idx > 0 && /\S/.test(ln));
    const bi = second === -1 ? '    ' : lines[second].match(/^\s*/)[0];
    const atBody = (ln) =>
        ln.length > bi.length &&
        ln.startsWith(bi) &&
        /\S/.test(ln[bi.length]);
    // isFocused ===/== false, false ===/== isFocused, and isFocused !==/!=
    // true all skip identically to !isFocused for a boolean focus flag.
    // Any other token must appear in positive form: `if (!bulkPending)`
    // would suppress exactly when it should fetch.
    const hasToken = (ln) => {
        if (token === '!isFocused') {
            return (
                ln.includes(token) ||
                /isFocused\s*={2,3}\s*false/.test(ln) ||
                /false\s*={2,3}\s*isFocused/.test(ln) ||
                /isFocused\s*!={1,2}\s*true/.test(ln)
            );
        }
        if (!ln.includes(token)) return false;
        // Positive form only: any negation (!x, x ==/=== false, x !=/!==
        // true and the Yoda mirrors, parenthesized or not) inverts the
        // check and must not satisfy the pin.
        const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const negated = new RegExp(
            `!\\s*\\(?\\s*${esc}|${esc}\\s*!={1,2}\\s*true|${esc}\\s*={2,3}\\s*false|false\\s*={2,3}\\s*${esc}|true\\s*!={1,2}\\s*${esc}`
        );
        return !negated.test(ln);
    };
    for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        if (!atBody(ln) || !hasToken(ln)) continue;
        // A matching `if` only guards when it sits at brace depth zero on
        // its own line: a nested `if (...) return` inside same-line braces
        // (e.g. `if (x) { if (y) return; }`) does not always guard.
        const braceDepth = (s) => {
            let d = 0;
            for (const ch of s) {
                if (ch === '{') d++;
                else if (ch === '}') d--;
            }
            return d;
        };
        let m;
        const reBare = /\bif\s*\([^;{}]*\)\s*return\b/g;
        while ((m = reBare.exec(ln))) {
            if (braceDepth(ln.slice(0, m.index)) === 0) return true;
        }
        const reSame = /\bif\s*\(.*\)\s*\{([^\n}]*)\breturn\b/g;
        while ((m = reSame.exec(ln))) {
            if (braceDepth(ln.slice(0, m.index)) === 0 && !/\bif\b/.test(m[1])) return true;
        }
        if (new RegExp('^' + bi + 'if\\s*\\(.*\\)\\s*\\{\\s*$').test(ln)) {
            for (let j = i + 1; j < Math.min(i + 7, lines.length); j++) {
                const inner = lines[j];
                if (/^\s*return\b/.test(inner)) return true;
                if (atBody(inner)) break;
            }
        }
    }
    return false;
}

test('no press= props (Tamagui press feedback is pressStyle)', () => {
    // Any spacing/newlines between tokens; any press= value is dead in
    // Tamagui (pressStyle is the API), single- or double-brace alike.
    const offenders = files.filter((f) =>
        /\bpress\s*=/.test(bareOf(f))
    );
    assert.deepEqual(
        offenders.map(rel),
        [],
        'bare press=... is ignored by Tamagui - use pressStyle'
    );
});

test("no transition prop (animation keys go via animation=)", () => {
    // Any value is dead: the prop never wires an animation driver key.
    const offenders = files.filter((f) =>
        /\btransition\s*=/.test(bareOf(f))
    );
    assert.deepEqual(
        offenders.map(rel),
        [],
        "transition=... wires no animation driver - use animation="
    );
});

test('no bare Button without an explicit chrome opt-out', () => {
    // Match whole opening tags brace- and quote-aware: [^>]* stops at the
    // /> of icon={<Ionicons … />}, so a later prop would be missed and
    // prop order would change the verdict. Comments are stripped first.
    const buttonOpens = (src) => {
        const tags = [];
        let i = 0;
        while (true) {
            const start = src.indexOf('<Button', i);
            if (start === -1) break;
            const after = src[start + 7] || '';
            if (!/[\s>/]/.test(after)) {
                i = start + 7;
                continue;
            }
            let j = start + 7;
            let depth = 0;
            let q = null;
            for (; j < src.length; j++) {
                const ch = src[j];
                if (q) {
                    if (ch === q && src[j - 1] !== '\\') q = null;
                } else if (ch === '"' || ch === "'" || ch === '`') {
                    q = ch;
                } else if (ch === '{') {
                    depth++;
                } else if (ch === '}') {
                    depth--;
                } else if (ch === '>' && depth === 0) {
                    break;
                }
            }
            tags.push({ tag: src.slice(start, j + 1), index: start });
            i = j + 1;
        }
        return tags;
    };
    const bare = (tag) =>
        !/backgroundColor/.test(tag) &&
        !/background=/.test(tag) &&
        !/chromeless/.test(tag) &&
        !/unstyled/.test(tag) &&
        !/variant=/.test(tag);
    const bad = [];
    for (const f of files) {
        const src = bareOf(f);
        for (const { tag, index } of buttonOpens(src)) {
            if (bare(tag)) {
                const line = src.slice(0, index).split('\n').length;
                bad.push(`${rel(f)}:${line}`);
            }
        }
    }
    assert.deepEqual(
        bad,
        [],
        'Button with no chrome props paints the default fill - pass an explicit background/backgroundColor/chromeless/unstyled/variant (values are deliberate, not checked)'
    );
});

test('addkey sheet uses the Tamagui v3 anatomy', () => {
    const src = read(path.join(ROOT, 'components', 'addkey.jsx'));
    // Match rendered JSX tags, not prose and not string literals: strip
    // comments first, then collect <Sheet.X tag opens outside strings, so
    // a commented-out part or a "use <Sheet.Container> here" hint string
    // can neither satisfy nor fail the check.
    const code = scan(src).bare;
    const tags = new Set();
    let i = 0;
    let q = null;
    while (i < code.length) {
        const ch = code[i];
        if (q) {
            if (ch === '\\') {
                i += 2;
            } else {
                if (ch === q) q = null;
                i++;
            }
        } else if (ch === '"' || ch === "'" || ch === '`') {
            q = ch;
            i++;
        } else {
            if (code.startsWith('<Sheet.', i)) {
                const m = code.slice(i).match(/^<Sheet\.([A-Za-z]+)/);
                if (m) tags.add(m[1]);
            }
            i++;
        }
    }
    assert.ok(!tags.has('Frame'), 'Sheet.Frame does not exist in v3');
    for (const part of ['Container', 'Background', 'ScrollView']) {
        assert.ok(tags.has(part), `addkey sheet must render <Sheet.${part}>`);
    }
});

test('drawer render callbacks are hooked above every session early-return', () => {
    // Every TOP-LEVEL hook call must precede every TOP-LEVEL conditional
    // return — single-line (`if (x) return …`) or brace-style (`if (x) {`
    // with a `return` inside the block, e.g. Patient's `if (!info)` view).
    // Otherwise the hook count changes between renders and the screen
    // redboxes. (Nested `if...return` inside callbacks/fetchers is fine
    // and ignored: only 4-space-indented component-body lines count.)
    for (const screen of ['Caretaker.jsx', 'Doctor.jsx', 'Patient.jsx', 'CreatePatient.jsx']) {
        const matches = files.filter((f) => f.endsWith(`screens/${screen}`));
        assert.equal(matches.length, 1, `expected one ${screen}`);
        const lines = bareOf(matches[0]).split('\n');
        const top = [];
        lines.forEach((ln, i) => {
            if (/^    \S/.test(ln)) top.push(i);
        });
        const isHookLine = (i) => /\buse[A-Z]\w*\(/.test(lines[i]);
        const isReturnLine = (i) => {
            const ln = lines[i];
            if (/\bif\s*\([^;{}]*\)\s*return\b/.test(ln)) return true;
            const open = ln.match(/^\s*if\s*\(.*\)\s*\{\s*$/);
            if (!open) return false;
            const baseIndent = ln.match(/^\s*/)[0].length;
            for (let j = i + 1; j < Math.min(i + 7, lines.length); j++) {
                const inner = lines[j];
                const indent = inner.match(/^\s*/)[0].length;
                if (indent <= baseIndent && /\S/.test(inner)) break;
                if (/^\s*return\b/.test(inner) && indent > baseIndent) return true;
            }
            return false;
        };
        const hookIdx = top.filter(isHookLine);
        const returnIdx = top.filter(isReturnLine);
        assert.ok(hookIdx.length > 0, `${screen} must use hooks`);
        assert.ok(returnIdx.length > 0, `${screen} must have a session guard`);
        assert.ok(
            hookIdx[hookIdx.length - 1] < returnIdx[0],
            `${screen}: a hook below a conditional return changes the hook count between renders`
        );
    }
});

test('drawers subscribe to focus internally; hosts keep stable callbacks', () => {
    // Sidebars subscribe to focus themselves instead of receiving it
    // through renderNavigationView (a focus prop would go stale/undefined
    // on screens that never pass it). Each host therefore defines its
    // drawer content once via useCallback and passes it by reference —
    // an inline `renderNavigationView={() => ...}` recreates the function
    // on every parent render (every keystroke on CreatePatient).
    for (const sidebar of ['components/Sidebar.jsx', 'components/Dsidebar.jsx']) {
        const src = bareOf(path.join(ROOT, sidebar));
        assert.ok(
            /const isFocused\s*=\s*useIsFocused\s*\(\s*\)\s*;?/.test(src),
            `${sidebar} must subscribe to focus internally`
        );
    }
    for (const screen of [
        'screens/Caretaker.jsx',
        'screens/Doctor.jsx',
        'screens/Patient.jsx',
        'screens/CreatePatient.jsx',
    ]) {
        const src = bareOf(path.join(ROOT, screen));
        assert.ok(
            !/isFocused\s*=\s*\{/.test(src),
            `${screen} must not prop-drill isFocused into the drawer`
        );
        assert.ok(
            /const renderNavView\s*=\s*useCallback\s*\(/.test(src),
            `${screen} must define the drawer content via useCallback`
        );
        assert.ok(
            /renderNavigationView\s*=\s*\{\s*renderNavView\s*\}/.test(src),
            `${screen} must pass the stable callback by reference (no inline lambda)`
        );
    }
    // The live props below are load-bearing freshness linkages, not
    // stability accidents: parent pull-to-refresh refetches the drawer
    // menu (refreshing), deleting a key refreshes the parent (onRefresh),
    // linking a home refreshes the doctor drawer (linkVersion). Dropping
    // one from the callback would stale-closure the drawer, so pin them
    // inside the renderNavView chunk itself — file-wide matching would
    // also hit RefreshControl and pass without drawer forwarding.
    const navChunk = (src, screen) => {
        // Balanced-paren extraction: works for single-line and multiline
        // callbacks alike (prettier collapses short ones to one line).
        const kw = 'const renderNavView';
        const start = src.indexOf(kw);
        assert.ok(start !== -1, `${screen} must define renderNavView`);
        const open = src.indexOf('(', src.indexOf('useCallback', start));
        assert.ok(open !== -1, `${screen} must define renderNavView via useCallback`);
        let depth = 0;
        let i = open;
        let q = null;
        for (; i < src.length; i++) {
            const ch = src[i];
            if (q) {
                if (ch === q && src[i - 1] !== '\\') q = null;
            } else if (ch === '"' || ch === "'" || ch === '`') {
                q = ch;
            } else if (ch === '(') {
                depth++;
            } else if (ch === ')') {
                depth--;
                if (depth === 0) break;
            }
        }
        assert.ok(depth === 0, `${screen} renderNavView must close`);
        return src.slice(start, i + 1);
    };
    const caretakerNav = navChunk(
        bareOf(path.join(ROOT, 'screens', 'Caretaker.jsx')),
        'screens/Caretaker.jsx'
    );
    assert.ok(
        /refreshing\s*=\s*\{\s*refreshing\s*\}/.test(caretakerNav) &&
            /onRefresh\s*=\s*\{\s*onRefresh\s*\}/.test(caretakerNav),
        'Caretaker must forward refreshing/onRefresh into the drawer'
    );
    const doctorNav = navChunk(
        bareOf(path.join(ROOT, 'screens', 'Doctor.jsx')),
        'screens/Doctor.jsx'
    );
    assert.ok(
        /refreshing\s*=\s*\{\s*refreshing\s*\}/.test(doctorNav) &&
            /onRefresh\s*=\s*\{\s*onRefresh\s*\}/.test(doctorNav) &&
            /linkVersion\s*=\s*\{\s*linkVersion\s*\}/.test(doctorNav),
        'Doctor must forward refreshing/onRefresh/linkVersion into the drawer'
    );
});

test('report and patient cards refetch on focus, not just mount', () => {
    // Cards stay mounted underneath the detail screens; without an
    // isFocused dep they serve stale docs after server-side changes.
    // Scoped to the chunk containing the fetch: a dummy useEffect with a
    // matching dep pair elsewhere must not satisfy this. Dep order is
    // irrelevant — only membership in the fetch effect's own array counts.
    const fetchDeps = (src, needle) => {
        // Chunk boundaries come from bare code (a hint string can never
        // open a phantom chunk); the needle itself is matched on code.
        const chunk = effectChunks(src).find((c) => c.code.includes(needle));
        const found = chunk && lastDeps(chunk.code);
        return found ? found.deps : [];
    };
    const reportCard = codeOf(
        path.join(ROOT, 'components', 'ReportCard.jsx')
    );
    assert.ok(
        /useIsFocused\(\)/.test(scan(reportCard).bare),
        'ReportCard must subscribe to focus'
    );
    const reportDeps = fetchDeps(reportCard, 'getreport?id=');
    assert.ok(
        reportDeps.includes('reportid') && reportDeps.includes('isFocused'),
        'ReportCard fetch effect must depend on isFocused'
    );
    const patientCard = codeOf(
        path.join(ROOT, 'components', 'PatientCard.jsx')
    );
    assert.ok(
        /useIsFocused\(\)/.test(scan(patientCard).bare),
        'PatientCard must subscribe to focus'
    );
    const patientDeps = fetchDeps(patientCard, 'getpatientcard?id=');
    assert.ok(
        patientDeps.includes('patientinfo') &&
            patientDeps.includes('initialInfo') &&
            patientDeps.includes('isFocused') &&
            patientDeps.includes('bulkPending'),
        'PatientCard fetch effect must depend on isFocused'
    );
    // Cold open mounts cards with initialInfo null while the bulk fetch is
    // in flight; without suppression each card would fire its individual
    // fetch too (2N for the same ids). The suppression itself must be a
    // top-level early return — a commented-out or nested check would fire
    // before checking. The host must pass the flag, derived from whether
    // the bulk has published for the current list.
    const patientFx = effectChunks(patientCard).find((c) =>
        c.code.includes('getpatientcard?id=')
    );
    assert.ok(patientFx, 'PatientCard fetch effect must exist');
    const patientBare = patientFx.bare;
    assert.ok(
        topGuarded(patientBare, 'bulkPending'),
        'PatientCard must suppress its individual fetch while bulk is pending'
    );
    assert.ok(
        patientBare.search(/bulkPending/) !== -1 &&
            patientBare.search(/bulkPending/) < patientBare.search(/async function/),
        'the suppression must precede the fetch it suppresses'
    );
    const caretakerCode = scan(
        read(path.join(ROOT, 'screens', 'Caretaker.jsx'))
    ).bare;
    assert.ok(
        /bulkPending=\{[^}]*\}/.test(caretakerCode) &&
            /bulkedListRef\.current\s*!==\s*list/.test(caretakerCode),
        'Caretaker must pass bulkPending derived from bulk coverage'
    );
});

test('error views yield to cached data (banner + stale, not blank)', () => {
    // A transient failure on BACK must not blank a populated screen: the
    // full error shows only when there is nothing cached, otherwise a
    // banner sits above the stale data. Pin both the gated condition and
    // the banner copy per surface (strings kept for copy, code structure
    // checked on stripped code).
    const check = (file, condRe, banner) => {
        const { bare } = scan(read(path.join(ROOT, file)));
        assert.ok(condRe.test(bare), `${file} must gate its full error on empty cache`);
        // Banner copy lives in JSX text, which survives stripping; a plain
        // string literal with the same words does not satisfy the pin.
        assert.ok(bare.includes(banner), `${file} must banner stale data on refresh failure`);
    };
    check(
        'screens/Caretaker.jsx',
        /loadError && list === null|list === null && loadError/,
        'Could not refresh. Showing last known residents.'
    );
    check(
        'screens/Doctor.jsx',
        /loadError && list === null|list === null && loadError/,
        'Could not refresh. Showing last known reports.'
    );
    check(
        'components/ReportCard.jsx',
        /loadError && !data|!data && loadError/,
        'Could not refresh. Showing last known report.'
    );
    check(
        'components/PatientCard.jsx',
        /loadError && !totinfo|!totinfo && loadError/,
        'Could not refresh. Showing last known info.'
    );
});

test('search pill input sets no lineHeight (hides typed text on Android)', () => {
    const src = read(path.join(ROOT, 'components', 'Searchbar1.jsx'));
    // Bound the slice to the SearchPill component: a lineHeight on some
    // later, unrelated Text must not fail this test.
    const start = src.indexOf('export function SearchPill');
    const end = src.indexOf('export default function Searchbar1');
    assert.ok(start !== -1 && end > start, 'SearchPill must exist');
    const pill = scan(src.slice(start, end)).bare;
    assert.ok(
        !/lineHeight/.test(pill),
        'lineHeight on the single-line search Input paints an empty box on Android'
    );
});

test('caretaker bulk is chained off the focus-watched list fetch', () => {
    // One BACK = one list fetch + one bulk: the list effect watches
    // isFocused (and the refresh toggle), and the bulk effect watches the
    // list result alone — no focus dep (BACK double-fire), no refreshing
    // dep (refresh-timer-after-blur background run, refresh double-fire,
    // stale rerun after a failed list fetch). Same ids must still refetch
    // (card data changes under stable patient ids), so no id-compare
    // bail-out.
    const chunks = effectChunks(read(path.join(ROOT, 'screens', 'Caretaker.jsx')));
    const byBody = (needle) => chunks.find((chunk) => chunk.code.includes(needle));
    const listFx = byBody('/en/getpatients');
    const bulkFx = byBody('getpatientcard');
    assert.ok(listFx && bulkFx, 'both list and bulk effects must exist');
    const listDeps = lastDeps(listFx.code);
    const bulkDeps = lastDeps(bulkFx.code);
    assert.ok(
        listDeps &&
            listDeps.deps.includes('ready') &&
            listDeps.deps.includes('isFocused') &&
            listDeps.deps.includes('refreshing'),
        'the list fetch effect must watch ready, focus and refresh'
    );
    assert.ok(
        bulkDeps &&
            bulkDeps.deps.includes('ready') &&
            bulkDeps.deps.includes('list') &&
            !bulkDeps.deps.includes('isFocused') &&
            !bulkDeps.deps.includes('refreshing'),
        'the bulk effect must watch the list result alone'
    );
    assert.ok(
        /if\s*\(\s*!list/.test(bulkFx.bare),
        'the bulk effect must still handle the empty list'
    );
    // The re-check must be top-level (a nested check inside fetchCards
    // would fire all N requests before checking) and ahead of the
    // empty-list handling. The post-await publish must read live focus
    // from the ref — blur never re-runs this effect, so no cleanup flag
    // can catch blur-during-bulk.
    const bulkBare = bulkFx.bare;
    const emptyAt = bulkBare.search(/if\s*\(\s*!list/);
    assert.ok(
        emptyAt !== -1 && topGuarded(bulkBare.slice(0, emptyAt)),
        'the bulk effect must re-check focus at top level first'
    );
    assert.ok(
        /isFocusedRef\.current/.test(bulkBare),
        'the bulk publish must read live focus from the ref'
    );
    // ...and read it AFTER the fetch resolves: a pre-await check cannot see
    // a blur that happens while the requests are in flight.
    assert.ok(
        bulkBare.search(/\bawait\b/) !== -1 &&
            bulkBare.search(/\bawait\b/) < bulkBare.search(/isFocusedRef\.current/),
        'the live focus read must follow the awaited fetch'
    );
    assert.ok(
        /isFocusedRef\.current\s*=\s*isFocused/.test(scan(read(path.join(ROOT, 'screens', 'Caretaker.jsx'))).bare),
        'the focus ref must stay wired to useIsFocused'
    );
    // Merge, don't replace: a partial bulk failure must keep the previous
    // data for failed keys instead of blanking them.
    assert.ok(
        /\.\.\.(prev|merged)/.test(bulkBare),
        'the bulk publish must merge into cached cards, not replace them'
    );
});

test('every isFocused-watching fetch skips while unfocused', () => {
    // Per-effect, not per-file: split each file into useEffect chunks; any
    // chunk whose own dep array mentions isFocused must guard on it in the
    // same chunk, or it fires on blur (navigate-away) as well as on focus.
    // Only a top-level early return counts: comments and nested-function
    // guards do not stop the effect body itself (see module-scope
    // topGuarded).
    const bad = [];
    for (const f of files) {
        // Strip first: a commented-out useEffect mentioning isFocused must
        // not split into a phantom chunk that fails the guard check.
        // Strings stripped too: prose string mentions must not count.
        const src = bareOf(f);
        const chunks = src.split(/(?=useEffect\s*\()/g).slice(1);
        for (const chunk of chunks) {
            const found = lastDeps(chunk);
            if (!found || !/\bisFocused\b/.test(found.deps.join(','))) continue;
            if (!topGuarded(chunk.slice(0, found.index))) {
                bad.push(`${rel(f)} (deps [${found.deps.join(', ')}])`);
            }
        }
    }
    assert.deepEqual(
        bad,
        [],
        'isFocused in an effect deps without a guard in the same effect fires on blur'
    );
});

test('focus-driven fetches keep their isFocused dep (dep+guard cannot go together)', () => {
    // The blur test only inspects effects whose dep array already contains
    // isFocused — deleting the dep and the guard together stays green while
    // freshness silently dies (stale queue, stale resident, blur storms,
    // stale session). Pin presence per effect, identified by its request.
    // `ready` is pinned where the effect early-returns on it: without the
    // dep, the async ready flip never refires the effect and the screen
    // sits on its loading view forever.
    const pinned = [
        ['screens/Doctor.jsx', '/en/getreports', ['ready', 'isFocused', 'refreshing', 'addkey']],
        ['components/PatientInfo.jsx', 'getpatient?id=', ['ready', 'refreshing', 'isFocused', 'info']],
        ['components/Sidebar.jsx', 'getoldagehomeinfo', ['refresh', 'isFocused', 'refreshing']],
        ['components/Dsidebar.jsx', 'getdoctorinfo', ['isFocused', 'refreshing', 'refresh', 'linkVersion']],
        ['api/useRequireSession.js', '/en/checksession', ['isFocused']],
    ];
    const missing = [];
    for (const [file, needle, required] of pinned) {
        const chunk = effectChunks(read(path.join(ROOT, file))).find((c) =>
            c.code.includes(needle)
        );
        const found = chunk && lastDeps(chunk.code);
        const deps = found ? found.deps : [];
        for (const dep of required) {
            if (!deps.includes(dep)) missing.push(`${file} missing ${dep}`);
        }
    }
    assert.deepEqual(
        missing,
        [],
        'focus/ready freshness deps must stay in their effects'
    );
});

test('isFocused-watching async effects discard late resolves after blur', () => {
    // Entry guards stop new work; a fetch already in flight when blur hits
    // resolves afterwards. Any effect that awaits and then publishes
    // (setState or navigate) must drop the result via a cancelled flag
    // wired to the effect cleanup — React runs the cleanup on blur, since
    // isFocused is a dep. (The chained bulk is exempt: it has no focus dep
    // by design and re-checks focus at entry; its source, setlist, is
    // cancelled at the list effect instead.)
    const bad = [];
    for (const f of files) {
        if (!/\.(jsx|js|ts|tsx)$/.test(f)) continue;
        const src = bareOf(f);
        const chunks = src.split(/(?=useEffect\s*\()/g).slice(1);
        for (const chunk of chunks) {
            const found = lastDeps(chunk);
            if (!found || !/\bisFocused\b/.test(found.deps.join(','))) continue;
            const code = scan(chunk).bare;
            const asyncAt = code.search(/\bawait\b|\.then\s*\(/);
            if (asyncAt === -1) continue;
            // Declared, cleaned up, AND consulted after the async work: a
            // bare `cancelled = true` in the body never runs on blur (body
            // code does not run unfocused), and a flag nobody reads never
            // discards the resolve.
            const wired =
                /\blet\s+cancelled\b/.test(code) &&
                /return\s*\(\s*\)\s*=>\s*(?:\{[^}]*cancelled\s*=\s*true[^}]*\}|cancelled\s*=\s*true)/.test(code) &&
                (/if\s*\(\s*cancelled\s*\)\s*return/.test(code.slice(asyncAt)) ||
                    /if\s*\(\s*!cancelled\s*\)/.test(code.slice(asyncAt)));
            if (!wired) {
                bad.push(`${rel(f)} (async without wired cancelled)`);
            }
        }
    }
    assert.deepEqual(
        bad,
        [],
        'async focus-watching effects must discard late resolves via cancelled'
    );
});

test('every frontend module parses (catches edit typos before Metro does)', () => {
    // Metro only fails at runtime on the device; a duplicated brace like
    // `if (x) { if (x) {` once shipped to the emulator red-screened the
    // whole app. Parse everything here instead. @babel/core is an explicit
    // devDependency, so its absence is a failure, not a skip.
    let babel;
    let preset;
    try {
        babel = require('@babel/core');
        preset = require('babel-preset-expo');
    } catch {
        assert.fail('@babel/core must be installed (explicit devDependency)');
    }
    const failures = [];
    for (const f of files) {
        if (!/\.(jsx|js|ts|tsx)$/.test(f)) continue;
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
