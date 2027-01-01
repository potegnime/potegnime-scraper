const { getJson, getText, postJson } = require('../utils/http');
const { createResult, decodeEntities, getInfoHash, parseSize } = require('../utils/torrent');

/*
ThePirateBay blocks servers of some hosting providers, ours included. So there are three ways to its torrents, each is
used only when the one before it does not work:
1. apibay.org, the official API
2. Knaben, a search engine with a public API that indexes ThePirateBay
3. public mirrors of the website, slower and only 30 results
*/
const API_URL = 'https://apibay.org/q.php';
const KNABEN_URL = 'https://api.knaben.org/v1';
const MIRRORS = ['https://thepiratebay0.org', 'https://piratebay.live', 'https://thehiddenbay.com', 'https://thepiratebay7.com'];

// Category codes of ThePirateBay and of Knaben
const CATEGORIES = {
    audio: { tpb: '100', knaben: [1000000] },
    video: { tpb: '200', knaben: [2000000, 3000000, 6000000] },
    applications: { tpb: '300', knaben: [4000000, 8000000] },
    games: { tpb: '400', knaben: [4001000, 7000000] },
    porn: { tpb: '500', knaben: [5000000] },
    other: { tpb: '600', knaben: [9000000, 10000000] }
};
const KNABEN_PC_GAMES = 4001000;
const KNABEN_SIZE = 300; // the maximum, the same torrent is often listed more than once

const isResult = torrent => torrent !== null;

function parseApi(response) {
    if (!Array.isArray(response)) throw new Error('Unexpected answer from ThePirateBay');
    // "No results returned" is a row with an all-zero hash, createResult drops it
    return response.map(torrent => createResult({
        source: 'thepiratebay',
        title: torrent.name,
        hash: torrent.info_hash,
        bytes: torrent.size,
        added: torrent.added,
        seeds: torrent.seeders,
        peers: torrent.leechers,
        imdb: torrent.imdb
    })).filter(isResult);
}

function parseKnaben(response, category) {
    if (!Array.isArray(response?.hits)) throw new Error('Unexpected answer from Knaben');
    return response.hits
        .filter(hit => hit.trackerId === 'thepiratebay')
        // Games are a part of applications there
        .filter(hit => category !== 'applications' || !hit.categoryId?.includes(KNABEN_PC_GAMES))
        .map(hit => createResult({
            source: 'thepiratebay',
            title: hit.title,
            hash: hit.hash,
            bytes: hit.bytes,
            added: Date.parse(hit.date) / 1000,
            seeds: hit.seeders,
            peers: hit.peers
        }))
        .filter(isResult);
}

/** "Uploaded 06-13 2012", "Uploaded 03-21 14:05" (this year) or "Uploaded Today 12:01" */
function parseUploaded(text, now = new Date()) {
    const match = /Uploaded\s+(\d\d)-(\d\d)\s+(?:(\d{4})|\d\d:\d\d)/.exec(text);
    if (match) return Date.UTC(match[3] || now.getUTCFullYear(), match[1] - 1, match[2]) / 1000;
    if (/Uploaded\s+(Today|\d+\s+min)/i.test(text)) return now.getTime() / 1000;
    if (/Uploaded\s+Y-day/i.test(text)) return now.getTime() / 1000 - 86400;
    return NaN;
}

function parseMirror(html) {
    if (!/The Pirate Bay/i.test(html)) throw new Error('Unexpected answer from a ThePirateBay mirror');
    return html.split('<tr').slice(1).map(row => {
        const magnet = /href="(magnet:[^"]+)"/.exec(row);
        const title = /class="detLink"[^>]*>([^<]+)</.exec(row);
        if (!magnet || !title) return null;

        const text = decodeEntities(row.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ');
        const [seeds, peers] = [...row.matchAll(/<td align="right">(\d+)<\/td>/g)].map(match => match[1]);
        return createResult({
            source: 'thepiratebay',
            title: decodeEntities(title[1]),
            hash: getInfoHash(decodeEntities(magnet[1])),
            bytes: parseSize(/Size\s+([\d.]+\s*[KMGT]?i?B)/i.exec(text)?.[1]),
            added: parseUploaded(text),
            seeds,
            peers
        });
    }).filter(isResult);
}

async function searchApi(query, category) {
    return parseApi(await getJson(API_URL, { q: query, cat: CATEGORIES[category]?.tpb || '' }));
}

async function searchKnaben(query, category) {
    return parseKnaben(await postJson(KNABEN_URL, {
        search_field: 'title',
        search_type: '100%',
        query,
        categories: CATEGORIES[category]?.knaben,
        order_by: 'seeders',
        order_direction: 'desc',
        size: KNABEN_SIZE,
        hide_unsafe: true
    }), category);
}

function searchMirrors(query, category) {
    const path = `/search/${encodeURIComponent(query)}/1/99/${CATEGORIES[category]?.tpb || '0'}`;
    return Promise.any(MIRRORS.map(async mirror => parseMirror(await getText(mirror + path))));
}

async function search(query, category) {
    const errors = [];
    for (const way of [searchApi, searchKnaben, searchMirrors]) {
        try {
            return await way(query, category);
        } catch (error) {
            errors.push(error.message);
        }
    }
    throw new Error(errors.join(', '));
}

module.exports = {
    name: 'ThePirateBay',
    categories: ['All', 'Audio', 'Video', 'Applications', 'Games', 'Porn', 'Other'],
    probe: 'ubuntu',
    search,
    searchMirrors,
    parseApi,
    parseKnaben,
    parseMirror,
    parseUploaded
};
