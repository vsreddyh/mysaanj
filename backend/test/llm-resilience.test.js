// Unit tests for the upload-pipeline resilience helpers in
// controllers/LLM.js: retryable-error classification, the stage timeout,
// and the model fallback chain. No network: the fallback driver takes an
// injected attempt function.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
    isRetryableModelError,
    withStageTimeout,
    withModelFallback,
    clampTotalTimeout,
    UPLOAD_TOTAL_TIMEOUT_MAX_MS,
} = require('../controllers/LLM.js');

test('isRetryableModelError treats overload/rate-limit/server errors as retryable', () => {
    const err = (props) => Object.assign(new Error('x'), props);
    assert.equal(isRetryableModelError(err({ status: 503 })), true);
    assert.equal(isRetryableModelError(err({ status: 429 })), true);
    assert.equal(isRetryableModelError(err({ statusCode: 504 })), true);
    assert.equal(isRetryableModelError(err({ status: 502 })), true);
    assert.equal(
        isRetryableModelError(new Error('model overloaded, try later')),
        true
    );
});

test('isRetryableModelError fails fast on our parse statuses and persistence errors', () => {
    const err = (props) => Object.assign(new Error('x'), props);
    // Our own stage-2 parse status must not retry (stage-1 422 already fast).
    assert.equal(isRetryableModelError(err({ statusCode: 502 })), false);
    assert.equal(isRetryableModelError(err({ statusCode: 422 })), false);
    // DB failures tagged by persistenceGuard never fail over, even with a
    // timeout-shaped message that the fallback regex would otherwise match.
    assert.equal(
        isRetryableModelError(
            Object.assign(new Error('operation timed out'), {
                isPersistenceError: true,
            })
        ),
        false
    );
});

test('isRetryableModelError fails fast on client/auth errors', () => {
    const err = (props) => Object.assign(new Error('x'), props);
    assert.equal(isRetryableModelError(err({ status: 400 })), false);
    assert.equal(
        isRetryableModelError(err({ status: 400, message: 'API key not valid' })),
        false
    );
    assert.equal(isRetryableModelError(new Error('nope')), false);
    assert.equal(isRetryableModelError(null), false);
    assert.equal(isRetryableModelError(undefined), false);
});

test('withStageTimeout resolves a fast promise', async () => {
    const out = await withStageTimeout(
        Promise.resolve('done'),
        'Test stage',
        1000
    );
    assert.equal(out, 'done');
});

test('withStageTimeout rejects a hanging promise with 504', async () => {
    const hanging = new Promise(() => {});
    await assert.rejects(
        withStageTimeout(hanging, 'Test stage', 20),
        (error) => {
            assert.equal(error.statusCode, 504);
            assert.match(error.publicMessage, /took too long/);
            return true;
        }
    );
});

test('withModelFallback returns the first success without trying the rest', async () => {
    const seen = [];
    const out = await withModelFallback(async (name) => {
        seen.push(name);
        return `ok:${name}`;
    }, 'Test stage');
    assert.ok(out.startsWith('ok:'));
    assert.equal(seen.length, 1);
});

test('withModelFallback fails over from a 503 to the next model', async () => {
    const seen = [];
    const out = await withModelFallback(async (name) => {
        seen.push(name);
        if (seen.length === 1) {
            throw Object.assign(new Error('overloaded'), { status: 503 });
        }
        return `ok:${name}`;
    }, 'Test stage');
    assert.ok(out.startsWith('ok:'));
    assert.equal(seen.length, 2);
    assert.notEqual(seen[0], seen[1]);
});

test('withModelFallback never normalizes persistence errors to 503', async () => {
    const flagged = Object.assign(new Error('db down'), {
        isPersistenceError: true,
    });
    await assert.rejects(
        withModelFallback(async () => {
            throw flagged;
        }, 'Test stage'),
        (error) => {
            assert.equal(error, flagged);
            assert.equal(error.statusCode, undefined);
            return true;
        }
    );
});

test('clampTotalTimeout caps the total at the client-paired ceiling', () => {
    assert.equal(clampTotalTimeout(undefined), 150000);
    assert.equal(clampTotalTimeout('999999'), 150000);
    assert.equal(clampTotalTimeout('garbage'), 150000);
    assert.equal(clampTotalTimeout('60000'), 60000);
});

test('withModelFallback passes the shared budget down to attempts', async () => {
    const seen = [];
    await withModelFallback(
        async (name, ms) => {
            seen.push([name, ms]);
            return 'ok';
        },
        'Test stage',
        () => 1234
    );
    assert.deepEqual(seen, [['gemini-3.8-flash', 1234]]);
});

test('withModelFallback defaults attempts to the full stage budget', async () => {
    const seen = [];
    await withModelFallback(async (name, ms) => {
        seen.push([name, ms]);
        return 'ok';
    }, 'Test stage');
    assert.deepEqual(seen, [['gemini-3.8-flash', 90000]]);
});

test('withModelFallback does not retry non-retryable errors', async () => {
    let calls = 0;
    await assert.rejects(
        withModelFallback(async () => {
            calls++;
            throw Object.assign(new Error('bad key'), { status: 400 });
        }, 'Test stage'),
        /bad key/
    );
    assert.equal(calls, 1);
});

test('withModelFallback normalizes total exhaustion to 503', async () => {
    await assert.rejects(
        withModelFallback(async () => {
            throw new Error('model overloaded, try later');
        }, 'Test stage'),
        (error) => {
            // Retryable-shaped errors with no status still surface a mapped
            // status so the route answers 503 instead of 500.
            assert.equal(error.statusCode, 503);
            assert.match(error.publicMessage, /unavailable/);
            return true;
        }
    );
});

test('withModelFallback preserves non-retryable errors untouched', async () => {
    const original = Object.assign(new Error('bad key'), { status: 400 });
    await assert.rejects(
        withModelFallback(async () => {
            throw original;
        }, 'Test stage'),
        (error) => {
            assert.equal(error, original);
            assert.equal(error.statusCode, undefined);
            return true;
        }
    );
});
