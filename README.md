# potegni.me scraper

Searches several torrent sites at once and turns magnet links into `.torrent` files. To learn more about the project, visit [GitHub organization](https://github.com/potegnime)

## Overview

- **Framework:** Express on Node.js
- **Downloads:** WebTorrent
- **Tests:** Node.js test runner
- **Sources:** ThePirateBay, YTS, EZTV, Nyaa, LimeTorrents and Torrents.csv, one file each in `scrapers/`

| Route | Purpose | Guest limit |
| --- | --- | --- |
| `GET /search?query=` | Search, optional `source` (one or more, separated by commas), `category` and `limit` (per source, max 100) | 30 per minute |
| `GET /download?magnet=` | `.torrent` file of a magnet link | 10 per minute |
| `GET /providers` | Names of the sources | None |
| `GET /categories` | Categories of each source | None |
| `GET /status` | Which sources work, checked every 30 minutes. `"ok":true` at the start means all of them | None |

Everything works without an account. Guests are limited per IP address, logged in users are not. They send the JWT from [potegnime-api](https://github.com/potegnime/potegnime-api) in the `Authorization` header, and an invalid token gets 401.

Answers of each source are kept in memory for 10 minutes (1 minute when nothing was found), so popular searches do not reach the sources every time. Errors are not cached.

## Development

Prerequisites:

- Node.js 22 and npm

### Running the API

1. Create `.env` from `example.env`<br>
    `NODE_ENV="development"` allows requests from localhost.
2. Set the public key<br>
    Put it in `keys/public.pem`. It has to be the same key as in potegnime-api. For instructions on how to generate a key pair see its [README](https://github.com/potegnime/potegnime-api/blob/main/README.md), Development section.
3. Run the API:<br><br>
    ```
    npm install
    npm run dev
    ```
    API runs on http://localhost:1337

Run the tests with `npm test`.

## Development guidelines

- Be cool
- Add a new source as a file in `scrapers/` and list it in `scrapers/index.js`

## Deployment

For deployment info consult internal [potegnime-wiki](https://github.com/potegnime/potegnime-wiki)

If you want to try out the production build locally run:

```
npm start
```

## License

GNU General Public License v3, see [LICENSE](./LICENSE).
