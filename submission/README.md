# Submission payloads

The exact text for the Anjoman submission form for Telegraph Season II: 400 miners (track 1), 58 scorer items (track 2: 14 from phases 1 and 2 and 44 from phase 3) and 1 app (track 3). Built 2026-12-02 16:04 UTC.

- `submit-bundle.json` holds every field of every item, as the form sends it.
- `submit-console.js` sends them with the same calls the form makes, after the wallet owner has signed in. It sends nothing until the owner types the command.

Every field is public text and every link is public. The scorers are in [telegraph-s2-scorers](https://github.com/zkasuran/telegraph-s2-scorers) (phase 3 in [PHASE3.md](https://github.com/zkasuran/telegraph-s2-scorers/blob/main/PHASE3.md)) and the app is [paydate](https://github.com/zkasuran/paydate).

## How the owner sends it

1. Sign in at https://anjoman.ai/dashboard/submit with the wallet that registered everything and save step 1 (the entry).
2. Open the browser console and paste the one line at the top of `submit-console.js`. Chrome asks you to type `allow pasting` once.
3. GitHub serves raw files from a cache that can lag about five minutes after a push, so wait that long after a new refresh before you start. `go({dry:true})` shows what would be sent. `go({dry:false, only:1, tracks:['WASM']})` sends one scorer as a test and `go({dry:false})` sends the rest. `mine()` lists what the site holds and `withdraw(id)` takes one back.
