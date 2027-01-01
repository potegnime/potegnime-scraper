const { getText } = require('../utils/http');
const { createResult, parseRss, parseSize } = require('../utils/torrent');

const SEARCH_URL = 'https://nyaa.si/';

function parse(xml) {
    return parseRss(xml).map(({ get }) => createResult({
        source: 'nyaa',
        title: get('title'),
        hash: get('nyaa:infoHash'),
        bytes: parseSize(get('nyaa:size')),
        added: Date.parse(get('pubDate')) / 1000,
        seeds: get('nyaa:seeders'),
        peers: get('nyaa:leechers')
    })).filter(Boolean);
}

/** Anime and other media from East Asia */
async function search(query, category) {
    if (!['all', 'video'].includes(category)) return [];
    return parse(await getText(SEARCH_URL, { page: 'rss', q: query }));
}

module.exports = { name: 'Nyaa', categories: ['All'], probe: 'one piece', search, parse };
