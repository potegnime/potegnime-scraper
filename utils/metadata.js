const { getInfoHash } = require('./torrent');

const TIMEOUT_MS = 30000;
const MAX_ACTIVE = 10;
const MAX_CACHED = 200;

const active = new Map(); // info hash => promise
const cache = new Map(); // info hash => .torrent file

/**
 * Get the .torrent file of a magnet link from its peers. Downloads only metadata, not the content.
 * @param {string} magnet - Magnet link
 * @returns {Promise<Uint8Array>} .torrent file. Rejects with `status` set to the fitting HTTP status.
 */
async function getTorrentFile(magnet) {
    const hash = getInfoHash(magnet);
    if (cache.has(hash)) return cache.get(hash);
    if (active.has(hash)) return active.get(hash);
    if (active.size >= MAX_ACTIVE) throw Object.assign(new Error('Too many downloads'), { status: 503 });

    const promise = fetchMetadata(magnet)
        .then(file => {
            if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value);
            cache.set(hash, file);
            return file;
        })
        .finally(() => active.delete(hash));
    active.set(hash, promise);
    return promise;
}

async function fetchMetadata(magnet) {
    const { default: WebTorrent } = await import('webtorrent');
    const client = new WebTorrent({ utp: false });
    let timer;
    try {
        return await new Promise((resolve, reject) => {
            timer = setTimeout(
                () => reject(Object.assign(new Error('No peer sent the metadata in time'), { status: 504 })),
                TIMEOUT_MS
            );
            client.on('error', reject);
            const torrent = client.add(magnet, { deselect: true });
            torrent.on('metadata', () => resolve(torrent.torrentFile));
        });
    } finally {
        clearTimeout(timer);
        client.destroy();
    }
}

module.exports = { getTorrentFile };
