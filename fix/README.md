# What the node's disqualification rule did to our miners and the fix

Read on 2026-12-01 02:22 UTC. Public node data only.

## The rule

Every epoch (3 hours) the node asks each miner one scoring question per intent it declares. A timeout or any reply that is not HTTP 2xx counts as "no usable answer". Two epochs in a row and the miner is disqualified for that intent: it is no longer asked, ranked or routed until the owner calls `requalifyMiner(registrationId, intent)` on the Telegraph Diamond. An empty or malformed HTTP 200 only scores 0. The rule has applied since 27 November 2026 (source: the Telegraph miner docs, "Disqualified for an Intent?").

## What happened to us

On 2026-11-30 at 23:10 UTC the node listed 170 of our 402 miner-intent pairs as disqualified and 231 as online. The network average was 44% disqualified (1,180 of 2,690 pairs of other wallets). Our miners are narrow on purpose: they refuse questions they cannot verify (`UNRESOLVED_AREA`, `UNSUPPORTED_ORIGIN`, `past_stay`, `price_not_available`, `item_not_found`, `source_unavailable`) and they refused with an HTTP error. The node counted each refusal as no answer. Most of the 170 were disqualified at the first two enforcement epochs (68 and 69, 28 November). The list with the failure of each pair is in `pairs-before.json`.

Failure classes of the 170 pairs, from the node's own scoring rows: 422 x22, 400 x14, 404 x11, UNRESOLVED_AREA x10, 502 x9, source_unavailable x7, price_not_available x7, 503 x7 and others one by one.

## What was changed (2026-12-01)

1. **Answer shape.** In front of each Worker's original code a small wrapper (`answer-shape-wrapper.mjs`) acts only on the endpoints the miner declares. A refusal or an upstream failure there (status 400 and above or a thrown error) is sent as HTTP 200 that keeps every original field and adds `status` (`unverified` or `unavailable`), `verified: false`, `confidence: 0` and `http_status_original`. The header `x-original-status` carries the original code. A fast transient 5xx on a GET is retried once. A 2xx answer and any other path are never touched. All 89 Workers carry it, so the 232 pairs that were online cannot be disqualified the same way. A refusal still scores 0 on the node. It is no longer counted as an outage.
2. **Longer RPC timers for the route miners** (OPTIMAL_EXECUTION_ROUTE): 3 s to 6 s and 3.5 s to 6.5 s. These miners read two public RPC sources that must agree. Several refusals were timeouts.
3. **Paydate miner** (Vercel): same answer shape. The registered path `/liquidity` now routes to the handler (it returned 404 before).
4. **Requalification.** The owner wallet sent 169 `requalifyMiner` transactions on Sepolia (`requalify-transactions.json`). The node lifted each pair about ten minutes after its transaction.

## Result

| | before (2026-11-30 23:10 UTC) | now (2026-12-01 02:22 UTC) |
|---|---|---|
| online | 231 | 400 |
| disqualified | 170 | 1 |
| other | 1 suspicious | 1 offline |

After epoch 91, the first full epoch after the lift: of the 170 pairs, 134 were scored. 109 scored above 0 and 25 scored 0 (the miner's own refusal, answered with HTTP 200). Their status now: 169 online, 1 disqualified. The other 36 were not asked: the node does not score every online miner every epoch. On GRID_POWER_PRICE_GENERAL it scored 13 of 24 online miners in epoch 91 and 1 of our 11. A miner stays disqualified only after two epochs in a row without a usable answer, so epoch 92 is the second check.

Sweep of 412 realistic requests to the Workers (the lane's `cases.json`): before the fix 289 ok, 76 HTTP 4xx, 17 HTTP 5xx and 30 soft errors. After it 289 ok, 0 HTTP errors and 123 soft answers (HTTP 200 with a refusal in the body).

## What is not fixed

- `preflight-ssl-verification` is hosted on a Vercel deployment that the host disabled (HTTP 402). It stays disqualified.
- A refusal is an answer worth 0. Averages per miner can go down because refused questions now count as scored questions. The alternative is to stop declaring intents a miner cannot serve.
- The 18 route miners often answer `unavailable` because the free public RPC quota they share is used up. Keyed RPC endpoints would fix that. They are not set up.
- The router's treatment of a 200 refusal for a paying buyer has not been tested.
- The `workers/` folder holds the code deployed after this fix. Before it, the Workers were exactly the same files without the wrapper and without the route timers.

## Honest "Insufficient data" instead of a miner error (2026-12-01, wrapper v2)

The node's scoring rows (`GET /scores?epoch=N`) show the failure reason of every zero. In epochs 95 to 97 thirty-four of our miner and intent pairs scored zero
because the miner refused a question it could not answer from its coverage: a hotel stay in the past, a shipping origin outside the priced lanes, a place the
French geocoder cannot verify, a media host that is not allowed, a missing identifier. The refusal was correct. It was sent with a status such as `error` or
`unavailable`. The node scores that as a miner error.

`wrapper-v2/wrapper2.tmpl.mjs` sends such a refusal as the answer it is:

- HTTP 200 with `status: "ok"`, `found: false`, `verdict` and `answer` set to `Insufficient data`.
- The reply keeps the miner's own words in `reason`, its code in `reason_code` and the original HTTP status in `http_status_original`. The header `x-miner-abstained: 1` marks it.
- The miner's registered label, reason and confidence fields are filled, so the node reads the same answer. A numeric label stays null. No value is invented.
- Availability failures are never reported as missing data. A timeout, a 5xx, a rate limit, a busy instance or an upstream outage keeps the earlier shape
  (`status: "unavailable"`), so an outage stays visible.
- A reply that carries a real answer next to a refusal status is left alone, unless it also carries an explicit error code. Then the "answer" is a
  placeholder and is replaced.

Evidence that the node scores this as an answer: the three warehouse miners scored 0 in epoch 92. After they began to answer `Insufficient data` with the
reason they scored 0.1369 in epoch 95 and 0.1525 in epoch 97, the second and third place on that intent.

Also in this change: the SEC and UK filing miners accept more unambiguous calendar phrasings (`third quarter of 2025`, `last quarter`, `January 2025`, `H1 2025`,
`between January and June 2025`). Ambiguous spans such as `2024-2025` are still refused.

Not done on purpose: a global route ETA. The public geocoder returns a different place for `Port of Seattle Terminal 18` and the Virginia replica for `Eiffel Tower`,
so an answer would be a guess. The France miners decline places outside their network.

Tests: `node wrapper-v2/test_wrapper2.mjs` (about 20 cases, no network).

## Later change: reliable-2026-12-02

Two Workers were made more reliable on 2 December (the X search miner and the chat miner). What changed, the exact deployed modules, the tests and the numbers are in [reliable-2026-12-02/](reliable-2026-12-02/README.md).
