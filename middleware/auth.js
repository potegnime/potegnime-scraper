const jwt = require("jsonwebtoken");

/**
 * Login is optional. Requests without a token go through as guests (no `req.user`).
 * A token that is sent has to be valid: 401 tells the frontend to refresh it.
 * @param {string} publicKey - RS256 public key in PEM format
 */
function optionalAuth(publicKey) {
    return (req, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader) return next();

        const details = {
            algorithms: ["RS256"],
            issuer: process.env.JWT_ISSUER,
            audience: process.env.JWT_AUDIENCE
        };
        jwt.verify(authHeader.split(" ")[1], publicKey, details, (err, user) => {
            if (err) {
                console.error("JWT_VERIFICATION_FAILED:", err.message);
                return res.status(401).json({ error: "Unauthorized" });
            }
            req.user = user;
            next();
        });
    };
}

module.exports = { optionalAuth };
