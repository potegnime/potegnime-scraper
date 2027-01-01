const express = require("express");
const router = express.Router();
const { getInfoHash } = require("../utils/torrent");
const { getTorrentFile } = require("../utils/metadata");

/**
 * GET /download
 * Download the .torrent file from a magnet link
 *
 * Query parameters:
 * - magnet: magnet link (required)
 *
 * Returns the .torrent file itself (not the content), 504 when no peer has it
 */
router.get("/download", async (req, res) => {
    const { magnet } = req.query;
    if (!magnet) {
        return res.status(400).json({ error: "Magnet parameter is required" });
    }
    // WebTorrent also accepts URLs and local paths, so let only magnet links through
    const hash = typeof magnet === "string" && getInfoHash(magnet);
    if (!hash) {
        return res.status(400).json({ error: "Invalid magnet link" });
    }

    try {
        const file = await getTorrentFile(magnet);
        // The torrent name can have characters that are not allowed in a header. The frontend sets its own name.
        res.setHeader("Content-Disposition", `attachment; filename="${hash}.torrent"`);
        res.setHeader("Content-Type", "application/x-bittorrent");
        return res.end(file);
    } catch (error) {
        console.error(`Download failed for ${hash}:`, error.message);
        return res.status(error.status || 500).json({ error: "Failed to download torrent file" });
    }
});

module.exports = router;
