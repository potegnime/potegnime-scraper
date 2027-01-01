const { getJson } = require('../utils/http');
const { createResult } = require('../utils/torrent');

const SHOWS_URL = 'https://api.tvmaze.com/search/shows';
const TORRENTS_URL = 'https://eztvx.to/api/get-torrents';
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

const words = text => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').match(/[\p{L}\p{N}]+/gu) || [];

/** Words that matter for comparing names, "Law & Order" is the same as "Law and Order" */
function keywords(text) {
    const all = words(text);
    const important = all.filter(word => !['the', 'and'].includes(word));
    return important.length ? important : all;
}

/** Split "breaking bad s02e03" into the show name, season and episode */
function parseQuery(query) {
    const match = /\bs(\d{1,2})(?:\s*e(\d{1,3}))?\b/i.exec(query);
    if (!match) return { show: query.trim(), season: null, episode: null };
    return {
        show: query.slice(0, match.index).trim(),
        season: Number(match[1]),
        episode: match[2] === undefined ? null : Number(match[2])
    };
}

/** TVmaze matches loosely, so take only a show whose name has every searched word */
function findShow(shows, name) {
    const wanted = keywords(name);
    const candidates = shows.map(({ show }) => show).filter(show => show.externals?.imdb);
    return candidates.find(show => keywords(show.name).join(' ') === wanted.join(' '))
        || candidates.find(show => wanted.every(word => keywords(show.name).includes(word)));
}

function parse(torrents, { show, season, episode }, imdb) {
    // EZTV files some torrents under the wrong show ("Breaking Brad" under Breaking Bad), so check the title too
    const wanted = show === imdb ? [] : keywords(show);

    return torrents
        .filter(torrent => wanted.every(word => words(torrent.title).includes(word)))
        .filter(torrent => season === null || Number(torrent.season) === season)
        // Episode 0 is a whole season pack
        .filter(torrent => episode === null || [0, episode].includes(Number(torrent.episode)))
        .map(torrent => createResult({
            source: 'eztv',
            title: torrent.title,
            hash: torrent.hash,
            bytes: torrent.size_bytes,
            added: torrent.date_released_unix,
            seeds: torrent.seeds,
            peers: torrent.peers,
            imdb
        }))
        .filter(Boolean);
}

/** The EZTV API has no text search, only a lookup by the IMDb id of a show */
async function search(query, category) {
    if (!['all', 'video'].includes(category)) return [];

    const wanted = parseQuery(query);
    let imdb = /^tt\d+$/.test(wanted.show) ? wanted.show : null;
    if (!imdb) {
        if (!words(wanted.show).length) return [];
        imdb = findShow(await getJson(SHOWS_URL, { q: wanted.show }), wanted.show)?.externals.imdb;
        if (!imdb) return [];
    }

    const getPage = page => getJson(TORRENTS_URL, { imdb_id: imdb.slice(2), limit: PAGE_SIZE, page });
    const first = await getPage(1);
    // Newest come first, so an older season can be on later pages
    const pages = wanted.season === null ? 1 : Math.min(Math.ceil(first.torrents_count / PAGE_SIZE) || 1, MAX_PAGES);
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => getPage(i + 2)));

    return parse([first, ...rest].flatMap(page => page.torrents || []), wanted, imdb);
}

module.exports = { name: 'Eztv', categories: ['All'], probe: 'the simpsons', search, parse, parseQuery, findShow };
