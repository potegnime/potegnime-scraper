const { cachedSearch } = require('./cache');
const { getInfoHash } = require('./torrent');

/**
 * Search the given providers in parallel
 * @param {Array} providers - Providers from scrapers/index.js
 * @param {string} query - Search query
 * @param {string} category - Torrent category in lowercase
 * @param {number} limit - Max results per provider
 * @returns {Promise<{results: object, failed: string[]}>} Torrents by provider, and providers that did not work
 */
async function searchProviders(providers, query, category, limit) {
    const settled = await Promise.allSettled(providers.map(provider => cachedSearch(provider, query, category, limit)));

    const results = {};
    const failed = [];
    const seen = new Set();
    settled.forEach(({ status, value, reason }, i) => {
        const key = providers[i].name.toLowerCase();
        results[key] = [];
        if (status === 'rejected') {
            console.warn(`Search failed for provider "${key}": ${reason.message}`, reason.cause?.code || '');
            failed.push(key);
            return;
        }
        for (const torrent of [...value].sort((a, b) => b.seeds - a.seeds)) {
            if (results[key].length >= limit) break;
            const hash = getInfoHash(torrent.url);
            if (seen.has(hash)) continue;
            seen.add(hash);
            results[key].push(torrent);
        }
    });
    return { results, failed };
}

module.exports = { searchProviders };
