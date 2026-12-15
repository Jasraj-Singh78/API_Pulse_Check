const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { validateApiResponse } = require('../src/utils/validator');
const { runWorkflow } = require('../src/utils/workflowRunner');

test('validator accepts matching status and expected JSON fields', () => {
    const result = validateApiResponse(
        { statusCode: 200, responseTime: 25, rawBody: JSON.stringify({ completed: false }) },
        { expectedStatus: 200, maxResponseTimeMs: 100, expectedFields: { completed: false } }
    );
    assert.equal(result.healthy, true);
    assert.equal(result.failureReason, null);
});

test('validator detects a functional field mismatch even when HTTP status is 200', () => {
    const result = validateApiResponse(
        { statusCode: 200, responseTime: 25, rawBody: JSON.stringify({ completed: false }) },
        { expectedStatus: 200, expectedFields: { completed: true } }
    );
    assert.equal(result.healthy, false);
    assert.match(result.failureReason, /Field mismatch.*completed/);
});

test('validator detects response-time threshold violations', () => {
    const result = validateApiResponse(
        { statusCode: 200, responseTime: 250, rawBody: '{}' },
        { maxResponseTimeMs: 100 }
    );
    assert.equal(result.healthy, false);
    assert.match(result.failureReason, /Latency exceeded/);
});

test('workflow stops after first failed step and marks later steps skipped', async t => {
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (req.url === '/good') res.end(JSON.stringify({ ok: true }));
        else if (req.url === '/mismatch') res.end(JSON.stringify({ ok: false }));
        else res.end(JSON.stringify({ reached: true }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const base = `http://127.0.0.1:${server.address().port}`;

    const result = await runWorkflow({
        name: 'Automated test workflow',
        steps: [
            { name: 'First', url: `${base}/good`, expectedStatus: 200, expectedFields: { ok: true } },
            { name: 'Second', url: `${base}/mismatch`, expectedStatus: 200, expectedFields: { ok: true } },
            { name: 'Third', url: `${base}/third`, expectedStatus: 200 }
        ]
    });

    assert.equal(result.healthy, false);
    assert.equal(result.steps[0].status, 'passed');
    assert.equal(result.steps[1].status, 'failed');
    assert.equal(result.steps[2].status, 'skipped');
});

test('workflow completes when every step satisfies its validation rules', async t => {
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ready: true }));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const url = `http://127.0.0.1:${server.address().port}/ready`;

    const result = await runWorkflow({
        name: 'Passing test workflow',
        steps: [
            { name: 'First', url, expectedStatus: 200, expectedFields: { ready: true } },
            { name: 'Second', url, expectedStatus: 200, expectedFields: { ready: true } }
        ]
    });

    assert.equal(result.healthy, true);
    assert.deepEqual(result.steps.map(step => step.status), ['passed', 'passed']);
});
