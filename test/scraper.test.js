const { test } = require('node:test');
const assert = require('node:assert');
const yts = require('../scrapers/yts');
const tpb = require('../scrapers/tpb');
const torrentscsv = require('../scrapers/torrentscsv');
const eztv = require('../scrapers/eztv');
const { getInfoHash, humanizeSize } = require('../utils/torrent');
const { searchProviders } = require('../utils/search');

const hash = digit => digit.repeat(40);
const ytsResponse = (...hashes) => ({
    data: { movies: [{ title: 'Movie', year: 2020, torrents: hashes.map(h => ({ hash: h, quality: '720p', size_bytes: 1024 })) }] }
});

test('yts: every quality is a result', () => {
    const results = yts.parse(ytsResponse(hash('a'), hash('b')));
    assert.deepStrictEqual(results.map(r => getInfoHash(r.url)), [hash('a'), hash('b')]);
    assert.strictEqual(results[0].title, 'Movie (2020) 720p');
});

test('yts: decoy data with one hash for everything is rejected', () => {
    assert.throws(() => yts.parse(ytsResponse(hash('a'), hash('a'))), /decoy/);
});

test('yts: no movies', () => assert.deepStrictEqual(yts.parse({ data: { movie_count: 0 } }), []));

test('tpb: placeholder row is dropped, a page that is not a list is an error', () => {
    assert.deepStrictEqual(tpb.parse([{ name: 'No results returned', info_hash: hash('0') }]), []);
    assert.throws(() => tpb.parse('<!DOCTYPE html>'));
});

test('torrentscsv: fake seed counts are dropped', () => {
    const row = (digit, seeders, completed) => ({ name: 'x', infohash: hash(digit), seeders, completed });
    const results = torrentscsv.parse({ torrents: [row('a', 55006, 108), row('b', 2741, 34431), row('c', 20, 3)] });
    assert.deepStrictEqual(results.map(r => r.seeds), ['2741', '20']);
});

test('eztv: season and episode in the query', () => {
    assert.deepStrictEqual(eztv.parseQuery('breaking bad S02E03'), { show: 'breaking bad', season: 2, episode: 3 });
    assert.deepStrictEqual(eztv.parseQuery('breaking bad s02'), { show: 'breaking bad', season: 2, episode: null });
    assert.deepStrictEqual(eztv.parseQuery('breaking bad'), { show: 'breaking bad', season: null, episode: null });
    const row = (season, episode, h) => ({ title: 'x', season, episode, hash: hash(h) });
    const rows = [row('2', '3', 'a'), row('2', '4', 'b'), row('2', '0', 'c'), row('3', '3', 'd')];
    assert.strictEqual(eztv.parse(rows, { show: 'x', season: 2, episode: 3 }, 'tt1').length, 2);
});

test('eztv: torrents of another show are dropped', () => {
    const rows = ['Breaking Brad S01E01', 'Breaking Bad S01E01'].map((title, i) => ({ title, hash: hash(String(i + 1)) }));
    const wanted = eztv.parseQuery('breaking bad');
    assert.deepStrictEqual(eztv.parse(rows, wanted, 'tt1').map(r => r.title), ['Breaking Bad S01E01']);
});

test('eztv: exact show name wins, unrelated shows are ignored', () => {
    const shows = ['The Office Party', 'The Office'].map(name => ({ show: { name, externals: { imdb: name } } }));
    assert.strictEqual(eztv.findShow(shows, 'the office').name, 'The Office');
    assert.strictEqual(eztv.findShow(shows, 'ubuntu'), undefined);
    const lawAndOrder = [{ show: { name: 'Law & Order', externals: { imdb: 'tt1' } } }];
    assert.ok(eztv.findShow(lawAndOrder, 'law and order'));
});

test('only magnet links have an info hash', () => {
    assert.strictEqual(getInfoHash(`magnet:?dn=x&xt=urn:btih:${hash('A')}&tr=y`), hash('a'));
    assert.strictEqual(getInfoHash('http://localhost/a.torrent'), null);
    assert.strictEqual(getInfoHash('/etc/passwd'), null);
});

test('humanizeSize', () => {
    assert.strictEqual(humanizeSize('1536'), '1.50 KB');
    assert.strictEqual(humanizeSize(undefined), '?');
});

test('search: a failed provider does not break others, duplicates and extra results are removed', async () => {
    const result = (digit, seeds) => ({ url: `magnet:?xt=urn:btih:${hash(digit)}`, seeds });
    const { results, failed } = await searchProviders([
        { name: 'A', search: async () => [result('a', '9'), result('b', '10')] },
        { name: 'B', search: async () => { throw new Error('blocked'); } },
        { name: 'C', search: async () => [result('a', '9'), result('c', '3'), result('d', '2'), result('e', '1')] }
    ], 'q', 'all', 2);
    assert.deepStrictEqual(results.a.map(r => r.seeds), ['10', '9']);
    assert.deepStrictEqual(results.c.map(r => r.seeds), ['3', '2']);
    assert.deepStrictEqual(failed, ['b']);
});
