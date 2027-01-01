const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require('dotenv').config();

// Import route controllers
const rootRoutes = require("./routes/root");
const providersRoutes = require("./routes/providers");
const categoriesRoutes = require("./routes/categories");
const searchRoutes = require("./routes/search");
const downloadRoutes = require("./routes/download");
const statusRoutes = require("./routes/status");
const providers = require("./scrapers");
const { createMonitor } = require("./utils/status");
const { optionalAuth } = require("./middleware/auth");
const { guestLimit } = require("./middleware/guest-limit");

/*
Initialize
*/
// API settings
const app = express();
const port = process.env.PORT || 1337;

// Middleware
app.use(express.json());

// CORS
app.use(cors({
    origin: (origin, callback) => {
        // allow non-browser or same-origin requests
        if (!origin) return callback(null, true);
        try {
            const host = new URL(origin).hostname.toLowerCase();
            if (host === "potegni.me") return callback(null, true);
            if (host === "potegnime-angular.pages.dev" || host.endsWith(".potegnime-angular.pages.dev")) return callback(null, true);

            // allow localhost in development
            if (process.env.NODE_ENV === "development" && host === "localhost") return callback(null, true);
        } catch (e) {
            // invalid origin => deny
        }
        // no CORS headers, so the browser blocks the response
        return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
    credentials: true
}));

// Load public key for JWT verification
let publicKey = null;
try {
    const keyPath = path.join(__dirname, "keys", "public.pem");
    publicKey = fs.readFileSync(keyPath, "utf8");
} catch (err) {
    console.error("Failed to load public key from keys/public.pem:", err.message);
    process.exit(1);
}

/*
Register routes. Everything works without login, but guests have limits.
*/
const monitor = createMonitor(providers);
app.use("/", rootRoutes);
app.use("/", statusRoutes(monitor));
app.use(optionalAuth(publicKey));
app.use("/search", guestLimit(30));
app.use("/download", guestLimit(10));
app.use("/", providersRoutes);
app.use("/", categoriesRoutes);
app.use("/", searchRoutes);
app.use("/", downloadRoutes);

// Start the server
app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
    monitor.start();
});