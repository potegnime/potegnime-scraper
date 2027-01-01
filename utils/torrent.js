const TRACKERS = [
    'udp://tracker.opentrackr.org:1337/announce',
    'udp://open.demonii.com:1337/announce',
    'udp://open.stealth.si:80/announce',
    'udp://tracker.torrent.eu.org:451/announce',
    'udp://exodus.desync.com:6969/announce',
    'udp://tracker.dler.org:6969/announce'
];

/**
 * Convert bytes to human readable size
 * @param {string|number} bytes - Size in bytes
 * @returns {string} Human readable size or "?"
 */
function humanizeSize(bytes) {
    let size = Number(bytes);
    if (!(size > 0)) return '?';

    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit++;
    }
    return `${size.toFixed(2)} ${units[unit]}`;
}

function formatTime(unixSeconds) {
    const seconds = Number(unixSeconds);
    return seconds > 0 ? new Date(seconds * 1000).toUTCString() : '?';
}

function buildMagnet(hash, title) {
    const trackers = TRACKERS.map(t => `&tr=${encodeURIComponent(t)}`).join('');
    return `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(title)}${trackers}`;
}

/**
 * Build one search result in the shape the frontend expects
 * @returns {object|null} null when there is no usable info hash, such a result cannot be downloaded
 */
function createResult({ source, title, hash, bytes, added, seeds, peers, imdb }) {
    if (!title || !/^[0-9a-f]{40}$/i.test(hash || '') || /^0+$/.test(hash)) return null;
    return {
        source,
        title,
        size: humanizeSize(bytes),
        time: formatTime(added),
        url: buildMagnet(hash.toLowerCase(), title),
        seeds: String(parseInt(seeds) || 0),
        peers: String(parseInt(peers) || 0),
        imdb: imdb || '?'
    };
}

/** Info hash of a magnet link in lowercase, null when it is not a BitTorrent v1 magnet link */
function getInfoHash(magnet) {
    const match = /^magnet:\?(?:.*&)?xt=urn:btih:([0-9a-f]{40}|[a-z2-7]{32})(?:&|$)/i.exec(magnet);
    return match ? match[1].toLowerCase() : null;
}

module.exports = { createResult, getInfoHash, humanizeSize };
