const express = require("express");
const router = express.Router();
const providers = require("../scrapers");

/**
 * GET /providers
 * Get list of available torrent providers
 * Query parameters:
 * - lowercase: return providers in lowercase (optional, default: false)
 */
router.get("/providers", (req, res) => {
    const names = ["All", ...providers.map(p => p.name)];
    return res.json({ providers: req.query.lowercase === "true" ? names.map(n => n.toLowerCase()) : names });
});

module.exports = router;
