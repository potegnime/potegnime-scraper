const { test } = require('node:test');
const assert = require('node:assert');
const yts = require('../scrapers/yts');
const tpb = require('../scrapers/tpb');
const torrentscsv = require('../scrapers/torrentscsv');
const eztv = require('../scrapers/eztv');
const nyaa = require('../scrapers/nyaa');
const limetorrents = require('../scrapers/limetorrents');
const { getInfoHash, humanizeSize, parseSize, decodeEntities } = require('../utils/torrent');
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
    assert.deepStrictEqual(tpb.parseApi([{ name: 'No results returned', info_hash: hash('0') }]), []);
    assert.throws(() => tpb.parseApi('<!DOCTYPE html>'));
});

test('tpb: only its own torrents are taken from Knaben', () => {
    const hit = (digit, trackerId, categoryId = [4000000]) => ({ title: 'x', hash: hash(digit), trackerId, categoryId, seeders: 5, peers: 1, date: '2021-07-01T23:00:00+00:00' });
    const response = { hits: [hit('a', 'thepiratebay'), hit('b', 'yts'), hit('c', 'thepiratebay', [4001000, 4000000])] };
    assert.strictEqual(tpb.parseKnaben(response, 'all').length, 2);
    assert.strictEqual(tpb.parseKnaben(response, 'applications').length, 1);
    assert.match(tpb.parseKnaben(response, 'all')[0].time, /01 Jul 2021/);
});

test('tpb: mirror page', () => {
    const html = `<title>The Pirate Bay</title><tr class="header"><th>Name</th></tr><tr>
        <td><div class="detName"><a href="/torrent/1" class="detLink" title="x">Tom &amp; Jerry</a></div>
        <a href="magnet:?xt=urn:btih:${hash('A')}&dn=x">m</a>
        <font class="detDesc">Uploaded 06-13&nbsp;2012, Size 1.50&nbsp;GiB, ULed by x</font></td>
        <td align="right">928</td><td align="right">83</td></tr>`;
    const [result, ...rest] = tpb.parseMirror(html);
    assert.strictEqual(rest.length, 0);
    assert.strictEqual(result.title, 'Tom & Jerry');
    assert.strictEqual(result.size, '1.50 GB');
    assert.match(result.time, /13 Jun 2012/);
    assert.deepStrictEqual([result.seeds, result.peers, getInfoHash(result.url)], ['928', '83', hash('a')]);
    assert.throws(() => tpb.parseMirror('<title>Loading...</title>'));
});

test('nyaa and limetorrents: RSS feeds', () => {
    const feed = item => `<rss version="2.0"><channel><title>feed</title><item>${item}</item></channel></rss>`;
    const [anime] = nyaa.parse(feed(`<title>A &amp; B</title><pubDate>Fri, 01 Jan 2027 07:59:42 -0000</pubDate>
        <nyaa:seeders>248</nyaa:seeders><nyaa:leechers>7</nyaa:leechers><nyaa:infoHash>${hash('b')}</nyaa:infoHash><nyaa:size>512.0 MiB</nyaa:size>`));
    assert.deepStrictEqual([anime.title, anime.size, anime.seeds, anime.peers], ['A & B', '512.00 MB', '248', '7']);
    const [lime] = limetorrents.parse(feed(`<title>x</title><size>1024</size><description>Seeds: 9 , Leechers 4</description>
        <enclosure url="https://itorrents.net/torrent/${hash('C')}.torrent?title=x" />`));
    assert.deepStrictEqual([getInfoHash(lime.url), lime.size, lime.seeds, lime.peers], [hash('c'), '1.00 KB', '9', '4']);
    assert.throws(() => nyaa.parse('<!DOCTYPE html>'));
});

test('made up swarms are dropped, popular real ones stay', () => {
    const row = (digit, seeders, leechers) => ({ name: 'x', info_hash: hash(digit), seeders, leechers });
    assert.deepStrictEqual(tpb.parseApi([row('a', 55006, 36663), row('b', 6000, 1500)]).map(r => r.seeds), ['6000']);
});

test('text helpers', () => {
    assert.strictEqual(parseSize('332.6 MiB'), 332.6 * 1024 ** 2);
    assert.strictEqual(parseSize('10 B'), 10);
    assert.ok(Number.isNaN(parseSize('?')));
    assert.strictEqual(decodeEntities('<![CDATA[a]]>'), 'a');
    assert.strictEqual(decodeEntities('&#39;&#x26;&unknown;&#9999999;'), "'&&unknown;&#9999999;");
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
