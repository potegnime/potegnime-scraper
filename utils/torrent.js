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

/** "1.85 GiB" to bytes, NaN when unknown */
function parseSize(size) {
    const match = /([\d.]+)\s*([KMGT]?)i?B/i.exec(size || '');
    return match ? parseFloat(match[1]) * 1024 ** ' KMGT'.indexOf(match[2].toUpperCase() || ' ') : NaN;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Text of an HTML or XML node */
function decodeEntities(text) {
    return text
        .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
        .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (entity, dec, hex, name) => {
            if (name) return ENTITIES[name.toLowerCase()] ?? entity;
            const code = dec ? Number(dec) : parseInt(hex, 16);
            return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
        })
        .trim();
}

/** Items of an RSS feed, `get` returns the text of a tag inside the item */
function parseRss(xml) {
    if (!/<rss[\s>]/i.test(xml)) throw new Error('Answer is not an RSS feed');
    return xml.split('<item>').slice(1).map(item => ({
        item,
        get: tag => {
            const start = item.indexOf(`<${tag}>`);
            const end = item.indexOf(`</${tag}>`, start);
            return start < 0 || end < 0 ? '' : decodeEntities(item.slice(start + tag.length + 2, end));
        }
    }));
}

/** Made up swarms, mostly on cracks and activators: thousands of seeds and exactly 2 peers for every 3 seeds */
function isFakeSwarm(seeds, peers) {
    return seeds > 1000 && Math.abs(peers / seeds - 2 / 3) < 0.005;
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
    if (isFakeSwarm(Number(seeds), Number(peers))) return null;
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

module.exports = { createResult, getInfoHash, humanizeSize, parseSize, decodeEntities, parseRss };
