const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

/**
 * Limit requests of guests by IP address. Logged in users (`req.user`) are not limited.
 * @param {number} limit - Requests per minute
 */
function guestLimit(limit) {
    return rateLimit({
        windowMs: 60 * 1000,
        limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        skip: req => Boolean(req.user),
        // Cloudflare sets the header and overwrites anything the visitor sends. The server is reachable only through it,
        // so without the header (local development) everybody shares the address of the connection.
        keyGenerator: req => ipKeyGenerator(req.headers["cf-connecting-ip"] || req.ip),
        message: { error: "Too many requests" }
    });
}

module.exports = { guestLimit };
