# Kisan Kafe store

Online store plus admin panel. Needs Node.js 22.13 or newer and no other packages.

- Start: double-click `START-KISAN-KAFE.bat`, or run `node server.js`
- Website: http://localhost:4180
- Admin: http://localhost:4180/admin (the first visit asks you to create a password)
- Forgot the password: stop the store, run `node server.js --reset-password`, start it again
- Checks: `node test.js` (uses a temporary store and a fake payment gateway)

Everything you enter (products, orders, photos, settings) is in the `data` folder. Back this folder up. It also holds customer details and the Razorpay secret, so never share it or put it in a public repository.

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
