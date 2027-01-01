const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { generateKeyPairSync } = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const { optionalAuth } = require("../middleware/auth");
const { guestLimit } = require("../middleware/guest-limit");

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" }
});

let server;

before(async () => {
    process.env.JWT_ISSUER = "issuer";
    process.env.JWT_AUDIENCE = "audience";
    const app = express();
    app.use(optionalAuth(publicKey));
    app.get("/whoami", (req, res) => res.json({ uid: req.user?.uid ?? null }));
    app.get("/limited", guestLimit(2), (req, res) => res.json({}));
    await new Promise(resolve => (server = app.listen(0, "127.0.0.1", resolve)));
});

after(() => server.close());

const token = (options = {}) =>
    jwt.sign({ uid: "1" }, privateKey, { algorithm: "RS256", issuer: "issuer", audience: "audience", expiresIn: 60, ...options });
const get = (path, headers) => fetch(`http://127.0.0.1:${server.address().port}${path}`, { headers });

test("auth: no token is a guest", async () => {
    const response = await get("/whoami");
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(await response.json(), { uid: null });
});

test("auth: valid token is a user, a bad one is rejected", async () => {
    const response = await get("/whoami", { Authorization: `Bearer ${token()}` });
    assert.deepStrictEqual(await response.json(), { uid: "1" });
    for (const bad of [token({ expiresIn: -60 }), token({ issuer: "other" }), "x", ""]) {
        assert.strictEqual((await get("/whoami", { Authorization: `Bearer ${bad}` })).status, 401);
    }
});

test("limit: counts guests by address, X-Forwarded-For does not help", async () => {
    const guest = (ip, forwarded = "1.1.1.1") =>
        get("/limited", { "CF-Connecting-IP": ip, "X-Forwarded-For": forwarded }).then(r => r.status);
    assert.deepStrictEqual([await guest("9.9.9.1"), await guest("9.9.9.1"), await guest("9.9.9.1", "2.2.2.2")], [200, 200, 429]);
    assert.strictEqual(await guest("9.9.9.2"), 200);
});

test("limit: logged in users are not limited", async () => {
    const headers = { Authorization: `Bearer ${token()}`, "CF-Connecting-IP": "9.9.9.3" };
    for (let i = 0; i < 4; i++) assert.strictEqual((await get("/limited", headers)).status, 200);
});
