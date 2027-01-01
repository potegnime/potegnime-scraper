const { getJson } = require('../utils/http');
const { createResult } = require('../utils/torrent');

const SEARCH_URL = 'https://torrents-csv.com/service/search';
const MAX_PAGES = 4;

/**
 * Fake torrents (mostly cracks and activators) report tens of thousands of seeds with almost no finished downloads.
 * Everyone who seeds has finished the download, so real torrents have it the other way around.
 */
const isFake = torrent => torrent.seeders > 1000 && torrent.completed < torrent.seeders;

function parse(response) {
    if (!Array.isArray(response?.torrents)) throw new Error('Unexpected answer from Torrents.csv');
    return response.torrents.filter(torrent => !isFake(torrent)).map(torrent => createResult({
        source: 'torrentscsv',
        title: torrent.name,
        hash: torrent.infohash,
        bytes: torrent.size_bytes,
        added: torrent.created_unix,
        seeds: torrent.seeders,
        peers: torrent.leechers
    })).filter(Boolean);
}

async function search(query, category, limit) {
    // No category data, so it cannot honour a filter
    if (category !== 'all') return [];

    // The API returns at most 25 torrents at once, `next` points to the following page
    const results = [];
    let after = null;
    for (let page = 0; page < MAX_PAGES && results.length < limit; page++) {
        try {
            const response = await getJson(SEARCH_URL, { q: query, size: limit, ...(after && { after }) });
            results.push(...parse(response));
            after = response.next;
        } catch (error) {
            if (page === 0) throw error;
            break; // keep what is already there
        }
        if (!after) break;
    }
    return results;
}

module.exports = { name: 'TorrentsCsv', categories: ['All'], probe: 'ubuntu', search, parse };
