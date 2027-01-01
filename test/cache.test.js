const { test } = require('node:test');
const assert = require('node:assert');
const { cachedSearch } = require('../utils/cache');

const MINUTE = 60 * 1000;

/** Provider that counts its searches, `answer` is called for each one */
function fakeProvider(name, answer) {
    const provider = { name, calls: 0, search: async () => { provider.calls++; return answer(); } };
    return provider;
}

test('cache: the same search is reused for 10 minutes, letter case and spaces do not matter', async t => {
    t.mock.timers.enable({ apis: ['Date'] });
    const provider = fakeProvider('reuse', () => ['torrent']);
    await cachedSearch(provider, 'The  Matrix', 'all', 100);
    assert.deepStrictEqual(await cachedSearch(provider, 'the matrix', 'all', 100), ['torrent']);
    assert.strictEqual(provider.calls, 1);

    t.mock.timers.tick(10 * MINUTE);
    await cachedSearch(provider, 'the matrix', 'all', 100);
    assert.strictEqual(provider.calls, 2);
});

test('cache: query, category, limit and provider are kept apart', async () => {
    const provider = fakeProvider('apart', () => ['torrent']);
    const other = fakeProvider('other', () => ['torrent']);
    await cachedSearch(provider, 'a', 'all', 100);
    await cachedSearch(provider, 'b', 'all', 100);
    await cachedSearch(provider, 'a', 'video', 100);
    await cachedSearch(provider, 'a', 'all', 50);
    await cachedSearch(other, 'a', 'all', 100);
    assert.strictEqual(provider.calls, 4);
    assert.strictEqual(other.calls, 1);
});

test('cache: searches at the same moment share one request', async () => {
    const provider = fakeProvider('shared', () => ['torrent']);
    await Promise.all([1, 2, 3].map(() => cachedSearch(provider, 'q', 'all', 100)));
    assert.strictEqual(provider.calls, 1);
});

test('cache: errors are not cached', async () => {
    const provider = fakeProvider('errors', () => {
        if (provider.calls === 1) throw new Error('blocked');
        return ['torrent'];
    });
    await assert.rejects(cachedSearch(provider, 'q', 'all', 100), /blocked/);
    assert.deepStrictEqual(await cachedSearch(provider, 'q', 'all', 100), ['torrent']);
});

test('cache: no results are kept only for a minute', async t => {
    t.mock.timers.enable({ apis: ['Date'] });
    const provider = fakeProvider('empty', () => []);
    await cachedSearch(provider, 'q', 'all', 100);
    await cachedSearch(provider, 'q', 'all', 100);
    assert.strictEqual(provider.calls, 1);
    t.mock.timers.tick(MINUTE);
    await cachedSearch(provider, 'q', 'all', 100);
    assert.strictEqual(provider.calls, 2);
});

test('cache: the oldest search is dropped when the cache is full', async () => {
    const provider = fakeProvider('full', () => ['torrent']);
    for (let i = 0; i <= 500; i++) await cachedSearch(provider, `q${i}`, 'all', 100);
    await cachedSearch(provider, 'q500', 'all', 100);
    assert.strictEqual(provider.calls, 501);
    await cachedSearch(provider, 'q0', 'all', 100);
    assert.strictEqual(provider.calls, 502);
});
