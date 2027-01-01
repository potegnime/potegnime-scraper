const { test } = require('node:test');
const assert = require('node:assert');
const { createMonitor } = require('../utils/status');

const provider = (name, search) => ({ name, probe: 'test', search });

test('status: a source is down after two failed checks and up again after a good one', async () => {
    let answer = async () => [{}];
    const monitor = createMonitor([provider('A', async () => [{}]), provider('B', () => answer())]);
    await monitor.check();
    assert.strictEqual(monitor.status().ok, true);

    answer = async () => { throw new Error('offline'); };
    await monitor.check();
    assert.strictEqual(monitor.status().ok, true);
    // No results for something that always has them is a failure too
    answer = async () => [];
    await monitor.check();
    assert.deepStrictEqual(monitor.status().sources.map(s => s.ok), [true, false]);
    assert.strictEqual(monitor.status().ok, false);

    answer = async () => [{}];
    await monitor.check();
    assert.strictEqual(monitor.status().ok, true);
});

test('status: every provider has a query to test with', () => {
    for (const { name, probe } of require('../scrapers')) assert.ok(probe, name);
});
