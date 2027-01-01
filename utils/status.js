const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const START_DELAY_MS = 10 * 1000;
// Sources have short hiccups, so one failed check is not an outage yet
const FAILS_UNTIL_DOWN = 2;

/**
 * Regularly searches every provider for something it always has, and remembers which ones do not answer.
 * @param {Array} providers - Providers from scrapers/index.js, `probe` is the query to test with
 */
function createMonitor(providers) {
    const state = new Map(providers.map(provider => [provider.name, { fails: 0, checkedAt: null, lastOkAt: null, error: null }]));

    async function checkProvider(provider) {
        const entry = state.get(provider.name);
        entry.error = null;
        try {
            const torrents = await provider.search(provider.probe, 'all', 20);
            if (!torrents.length) throw new Error('No results');
            entry.fails = 0;
            entry.lastOkAt = new Date().toISOString();
        } catch (error) {
            entry.fails++;
            entry.error = error.message;
            console.warn(`Source check failed for "${provider.name}" (${entry.fails}x): ${error.message}`);
        }
        entry.checkedAt = new Date().toISOString();
    }

    const check = () => Promise.all(providers.map(checkProvider));

    function status() {
        const sources = providers.map(({ name }) => {
            const { fails, checkedAt, lastOkAt } = state.get(name);
            return { name, ok: fails < FAILS_UNTIL_DOWN, checkedAt, lastOkAt };
        });
        return { ok: sources.every(source => source.ok), sources };
    }

    function start() {
        setTimeout(check, START_DELAY_MS).unref();
        setInterval(check, CHECK_INTERVAL_MS).unref();
    }

    return { check, status, start };
}

module.exports = { createMonitor };
