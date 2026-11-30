# Submission payloads

The exact text sent to the Anjoman submission form for Telegraph Season II: 400 miners (track 1), 14 scorers (track 2) and 1 app (track 3).

- `submit-bundle.json` holds every field of every item, as the form sends it.
- `submit-console.js` sends them with the same calls the form makes, after the wallet owner has signed in. It sends nothing until the owner types the command.

Every field is public text and every link is public. The scorers are in [telegraph-s2-scorers](https://github.com/zkasuran/telegraph-s2-scorers) and the app is [paydate](https://github.com/zkasuran/paydate).
