const { getJson } = require('../utils/http');
const { createResult } = require('../utils/torrent');

const SEARCH_URL = 'https://apibay.org/q.php';

const CATEGORIES = {
    audio: '100',
    video: '200',
    applications: '300',
    games: '400',
    porn: '500',
    other: '600'
};

function parse(response) {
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
    })).filter(Boolean);
}

async function search(query, category) {
    return parse(await getJson(SEARCH_URL, { q: query, cat: CATEGORIES[category] || '' }));
}

module.exports = {
    name: 'ThePirateBay',
    categories: ['All', 'Audio', 'Video', 'Applications', 'Games', 'Porn', 'Other'],
    search,
    parse
};
