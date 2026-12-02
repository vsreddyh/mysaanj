const test = require('node:test');
const assert = require('node:assert/strict');
const {
    extractJson,
    parseReportDate,
} = require('../controllers/LLM.js');

test('extractJson parses a bare object', () => {
    assert.deepEqual(extractJson('{"a":1}'), { a: 1 });
});

test('extractJson strips markdown fences and prose', () => {
    const text = 'Here you go:\n```json\n{"a":1,"b":[2]}\n```\nDone.';
    assert.deepEqual(extractJson(text), { a: 1, b: [2] });
});

test('extractJson takes the first balanced object', () => {
    assert.deepEqual(extractJson('{"a":1} junk {"b":2}'), { a: 1 });
});

test('extractJson throws on no object', () => {
    assert.throws(() => extractJson('no json here'), /No JSON/);
});

test('parseReportDate parses DD/MM/YYYY', () => {
    const d = parseReportDate('24/03/2019');
    assert.equal(d.getFullYear(), 2019);
    assert.equal(d.getMonth(), 2);
    assert.equal(d.getDate(), 24);
});

test('parseReportDate falls back on impossible dates', () => {
    const before = Date.now();
    const d = parseReportDate('31/02/2019');
    assert.ok(d.getTime() >= before);
});

test('parseReportDate falls back on garbage', () => {
    const before = Date.now();
    assert.ok(parseReportDate('not a date').getTime() >= before);
    assert.ok(parseReportDate(undefined).getTime() >= before);
});
