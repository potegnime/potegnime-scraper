const { getJson } = require('../utils/http');
const { createResult } = require('../utils/torrent');

const SEARCH_URL = 'https://movies-api.accel.li/api/v2/list_movies.json';
const MAX_LIMIT = 50; // the API falls back to 20 for anything larger

function parse(response) {
    const movies = response?.data?.movies || [];

    // Each quality is a separate torrent
    const torrents = movies.flatMap(movie => (movie.torrents || []).map(torrent => ({ movie, torrent })));

    // YTS answers clients it does not like with one hash for everything. Wrong magnets are worse than none.
    const hashes = new Set(torrents.map(({ torrent }) => torrent.hash));
    if (torrents.length > 1 && hashes.size === 1) throw new Error('YTS returned decoy data');

    return torrents.map(({ movie, torrent }) => createResult({
        source: 'yts',
        title: `${movie.title} (${movie.year}) ${[torrent.quality, torrent.type, torrent.video_codec].filter(Boolean).join(' ')}`,
        hash: torrent.hash,
        bytes: torrent.size_bytes,
        added: torrent.date_uploaded_unix,
        seeds: torrent.seeds,
        peers: torrent.peers,
        imdb: movie.imdb_code
    })).filter(Boolean);
}

async function search(query, category, limit) {
    if (!['all', 'movies', 'video'].includes(category)) return [];
    return parse(await getJson(SEARCH_URL, {
        query_term: query,
        sort_by: 'seeds',
        order_by: 'desc',
        limit: Math.min(limit, MAX_LIMIT)
    }));
}

module.exports = { name: 'Yts', categories: ['All', 'Movies'], probe: 'batman', search, parse };
