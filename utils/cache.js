const TTL_MS = 10 * 60 * 1000;
// Sources sometimes answer with nothing by mistake, so do not hold on to that for long
const EMPTY_TTL_MS = 60 * 1000;
const MAX_ENTRIES = 500;

const cache = new Map(); // key => { torrents, expiresAt }, oldest first
const active = new Map(); // key => promise

/**
 * Search one provider, or reuse its recent answer. The same searches at the same moment share one request.
 * Errors are not cached. The returned array is shared, so it must not be changed.
 * @param {object} provider - Provider from scrapers/index.js
 * @param {string} query - Search query
 * @param {string} category - Torrent category in lowercase
 * @param {number} limit - Max results
 * @returns {Promise<Array>} Torrents
 */
async function cachedSearch(provider, query, category, limit) {
    const normalized = query.trim().replace(/\s+/g, ' ').toLowerCase();
    const key = JSON.stringify([provider.name, normalized, category, limit]);

    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.torrents;
    if (active.has(key)) return active.get(key);

    const promise = provider.search(query, category, limit)
        .then(torrents => {
            cache.delete(key); // an expired entry would keep its old place
            if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
            cache.set(key, { torrents, expiresAt: Date.now() + (torrents.length ? TTL_MS : EMPTY_TTL_MS) });
            return torrents;
        })
        .finally(() => active.delete(key));
    active.set(key, promise);
    return promise;
}

module.exports = { cachedSearch };
