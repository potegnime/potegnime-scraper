const express = require("express");

/**
 * GET /status
 * Which providers work, from checks that run every 30 minutes. `ok` is false when any of them is down, so an uptime
 * monitor can look for `"ok":true` at the start of the answer.
 */
module.exports = monitor => {
    const router = express.Router();
    router.get("/status", (req, res) => res.set("Cache-Control", "no-store").json(monitor.status()));
    return router;
};
