const express = require("express");
const router = express.Router();
const providers = require("../scrapers");

/**
 * GET /categories
 * Get available categories by provider. Not called from frontend anymore, but kept here just in case. Angular now has its own hardcoded categories.
 *
 * Query parameters:
 * - lowercase: return categories in lowercase (optional, default: false)
 */
router.get("/categories", (req, res) => {
    const format = text => req.query.lowercase === "true" ? text.toLowerCase() : text;
    return res.json(Object.fromEntries(providers.map(p => [format(p.name), p.categories.map(format)])));
});

module.exports = router;
