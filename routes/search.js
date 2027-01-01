const express = require("express");
const router = express.Router();
const providers = require("../scrapers");
const { searchProviders } = require("../utils/search");

const MAX_LIMIT = 100;

/**
 * GET /search
 * Search torrents across providers
 *
 * Query parameters:
 * - query: search query (required)
 * - category: torrent category (optional, default: all)
 * - source: torrent provider, or several separated by commas (optional, default: all)
 * - limit: number of results to return per provider (optional, default and max: 100)
 *
 * Returns 404 when nothing was found and 503 when no provider worked
 */
router.get("/search", async (req, res) => {
    try {
        const query = String(req.query.query ?? "").trim();
        const category = String(req.query.category ?? "all").toLowerCase();
        const sources = String(req.query.source ?? "all").toLowerCase().split(",");
        const limit = Math.min(Math.max(parseInt(req.query.limit) || MAX_LIMIT, 1), MAX_LIMIT);

        if (!query) {
            return res.status(400).json({ error: "Query parameter is required" });
        }

        const selected = providers.filter(p => sources.includes("all") || sources.includes(p.name.toLowerCase()));
        if (selected.length === 0) {
            return res.status(400).json({ error: "Invalid provider" });
        }

        const { results, failed } = await searchProviders(selected, query, category, limit);

        if (failed.length === selected.length) {
            return res.status(503).json({ error: "Providers are not available" });
        }
        if (Object.values(results).every(torrents => torrents.length === 0)) {
            return res.status(404).json({ error: "No results found" });
        }
        return res.json(results);
    } catch (error) {
        console.error("Error searching torrents:", error);
        return res.status(500).json({ error: "Server error" });
    }
});

module.exports = router;
