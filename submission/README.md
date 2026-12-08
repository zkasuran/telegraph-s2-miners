# Submission payloads

The exact text for the Anjoman submission form for Telegraph Season II: 419 miners (track 1), 107 scorer items (track 2: 14 from phases 1 and 2, 57 from phase 3 and 36 from phase 4) and 1 app (track 3). The optional Eval material section holds 101 more items, one per Intent ([eval-material](https://github.com/zkasuran/telegraph-s2-scorers/blob/main/eval-material/README.md)). Those rows were signed with a second wallet of the same owner, so they are sent from a sign-in with that wallet. Built 2026-12-08 05:16 UTC.

- `submit-bundle.json` holds every field of every item, as the form sends it.
- `submit-console.js` sends them with the same calls the form makes, after the wallet owner has signed in. It sends nothing until the owner types the command.

Every field is public text and every link is public. The scorers are in [telegraph-s2-scorers](https://github.com/zkasuran/telegraph-s2-scorers) (phase 3 in [PHASE3.md](https://github.com/zkasuran/telegraph-s2-scorers/blob/main/PHASE3.md) and phase 4 in [PHASE4.md](https://github.com/zkasuran/telegraph-s2-scorers/blob/main/PHASE4.md)) and the app is [paydate](https://github.com/zkasuran/paydate).

## How the owner sends it

1. Sign in at https://anjoman.ai/dashboard/submit with the wallet that registered everything and save step 1 (the entry).
2. Open the browser console and paste the one line at the top of `submit-console.js`. Chrome asks you to type `allow pasting` once.
3. GitHub serves raw files from a cache that can lag about five minutes after a push, so wait that long after a new refresh before you start. `go({dry:true})` shows what would be sent. `go({dry:false, only:1, tracks:['WASM']})` sends one scorer as a test and `go({dry:false})` sends the rest. `mine()` lists what the site holds and `withdraw(id)` takes one back.
4. Eval material is a separate sign-in: the site lists eval rows by the wallet that signed them (the packet names it as `evalWallet`). Sign in with that wallet, save the entry step again, paste the same line, run `go({dry:true})`, then `go({dry:false, only:1, tracks:['EVAL']})` and `go({dry:false})`. That sign-in holds no miners or scorers, so it sends only the eval items.
