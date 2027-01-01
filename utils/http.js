// Plain client name on purpose: YTS answers fake browser User-Agents with decoy data
const USER_AGENT = 'torrent-search/1.0';
const TIMEOUT_MS = 8000;

/**
 * GET a JSON document. Throws on HTTP errors, timeouts and non-JSON answers (block pages, parked domains).
 * @param {string} url - URL without query string
 * @param {object} params - Query parameters
 * @returns {Promise<any>} Parsed JSON
 */
async function getJson(url, params = {}) {
    const fullUrl = new URL(url);
    for (const [key, value] of Object.entries(params)) fullUrl.searchParams.set(key, value);

    const response = await fetch(fullUrl, {
        headers: { 'User-Agent': USER_AGENT, 'Accept': 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`${fullUrl.hostname} answered ${response.status}`);

    const body = await response.text();
    try {
        return JSON.parse(body);
    } catch {
        throw new Error(`${fullUrl.hostname} did not answer with JSON`);
    }
}

module.exports = { getJson };
