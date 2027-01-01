const { getText } = require('../utils/http');
const { createResult, parseRss } = require('../utils/torrent');

const SEARCH_URL = 'https://www.limetorrents.fun/searchrss/';

function parse(xml) {
    return parseRss(xml).map(({ item, get }) => {
        const [, seeds, peers] = /Seeds: (\d+)\s*, Leechers (\d+)/.exec(get('description')) || [];
        return createResult({
            source: 'limetorrents',
            title: get('title'),
            // The only place with the hash is the link to the .torrent file
            hash: /\/torrent\/([0-9a-f]{40})\.torrent/i.exec(item)?.[1],
            bytes: get('size'),
            added: Date.parse(get('pubDate')) / 1000,
            seeds,
            peers
        });
    }).filter(Boolean);
}

async function search(query, category) {
    if (category !== 'all') return [];
    return parse(await getText(`${SEARCH_URL}${encodeURIComponent(query)}/`));
}

module.exports = { name: 'LimeTorrents', categories: ['All'], probe: 'ubuntu', search, parse };
