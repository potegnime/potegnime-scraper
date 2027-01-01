// Plain client name on purpose: YTS answers fake browser User-Agents with decoy data
const USER_AGENT = 'torrent-search/1.0';
const TIMEOUT_MS = 8000;

/**
 * Request a text document. Throws on HTTP errors and timeouts.
 * @param {string} url - URL without query string
 * @param {object} params - Query parameters
 * @param {object} options - More fetch options
 * @returns {Promise<string>} Response body
 */
async function getText(url, params = {}, options = {}) {
    const fullUrl = new URL(url);
    for (const [key, value] of Object.entries(params)) fullUrl.searchParams.set(key, value);

    const response = await fetch(fullUrl, {
        ...options,
        headers: { 'User-Agent': USER_AGENT, ...options.headers },
        signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`${fullUrl.hostname} answered ${response.status}`);
    return response.text();
}

/** Same as getText, but also throws on non-JSON answers (block pages, parked domains) */
async function getJson(url, params, options) {
    const body = await getText(url, params, options);
    try {
        return JSON.parse(body);
    } catch {
        throw new Error(`${new URL(url).hostname} did not answer with JSON`);
    }
}

function postJson(url, body) {
    return getJson(url, {}, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
}

module.exports = { getText, getJson, postJson };
