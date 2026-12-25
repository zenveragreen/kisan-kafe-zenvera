# Kisan Kafe Zenvera

Online store plus admin panel. Needs Node.js 22.13 or newer and no other packages.

- Start: double-click `START-KISAN-KAFE.bat`, or run `node server.js`
- Website: http://localhost:4180
- Admin: http://localhost:4180/admin (the first visit asks you to create a password)
- Forgot the password: stop the store, run `node server.js --reset-password`, start it again
- Checks: `node test.js` (uses a temporary store and a fake payment gateway)

Everything you enter (products, orders, photos, settings) is in the `data` folder. Back this folder up. It also holds customer details and the Razorpay secret, so never share it or put it in a public repository.

## Information-only website on GitHub Pages

`node build-github.js` makes a website without cart, prices, checkout or admin panel in the `github-site` folder, using the texts, photos and products of the store on this computer. It is published from the `gh-pages` branch at https://zenveragreen-bot.github.io/kisan-kafe-zenvera/. After changing something in the admin panel, open **Publish website** there and press the button (or run `node publish.js`). It builds the pages, sends them to the `gh-pages` branch with the GitHub sign-in Git has on this computer, and waits until they are live. The button is only there on the computer that runs the store.

## Putting it online

Use a host that runs Node.js **and keeps files on a permanent disk** (a small VPS, or a Node host with a persistent volume). Static hosts will not work. Serve it over HTTPS and set:

| Variable | Value |
|---|---|
| `HOST` | `0.0.0.0` |
| `PORT` | the port your host gives you |
| `DATA_DIR` | a folder on the permanent disk |
| `SETUP_CODE` | a long random code; the admin page asks for it when creating the first password |
| `TRUST_PROXY` | `1` when the store is behind your host's proxy |
| `SITE_URL` | `https://zenveragreen.in` |

`DATA_DIR` may start with `~/` for the home folder, for example `~/kisan-kafe-data`. When `SITE_URL` is set, the www and non-www addresses both lead to it.

Run one copy of the server only.

## Free hosting on Cloudflare

The same store also runs on Cloudflare's free Workers plan (`wrangler.jsonc` and the `cloudflare` folder). Orders, settings and uploaded photos are kept in a Cloudflare Durable Object, not in the `data` folder, so a store put online this way starts fresh.

- Put it online: `npx wrangler deploy`, or connect the GitHub repository in Cloudflare under Workers & Pages (deploy command `npx wrangler deploy`)
- Add a secret named `SETUP_CODE` (a long random code), then open `/admin` and create the password with it
- Own domain: connect it to the Worker, then add the variable `SITE_URL`, for example `https://zenveragreen.in`
- Forgot the password: add or change the secret `RESET_PASSWORD` (any new value), then create a password again with the setup code
- Keep online payment off here: Cloudflare's terms do not allow collecting card details on a site that uses its free services. Cash on delivery is fine
- Copy of the orders: Admin, Orders, "Download for Excel"
- Checks: run `npx wrangler dev --port 4390 --var SETUP_CODE:test-setup-code --var SITE_URL:https://zenveragreen.in --var RZP_BASE:http://localhost:4292`, then `node test.js` with `CF_PORT=4390` (needs an empty store)
