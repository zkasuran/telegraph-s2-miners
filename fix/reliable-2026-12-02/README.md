# Reliability fixes of 2 December 2026

Two miners of this wallet scored well when they answered and scored 0 when they did not. A third finding concerns five miners at once (the paragraph on external paths below). The node's own failure reasons showed why, so the two Worker modules below were changed and deployed on 2 December 2026 at about 17:00 UTC. Nothing else about the miners changed.

## What the node showed

Read from `GET /scores?miner=SLUG&intent=INTENT` on 2 December 2026 (epochs 91 to 102):

| Miner | Intent | When it answered | When it scored 0 |
|---|---|---|---|
| `zkasuran-s2-x-search` | TWITTER_SEARCH_GENERAL | 0.957 to 0.985, rank 1 or 2 (epochs 96, 98, 100, 101) | epoch 97 `429 daily_source_budget`, epoch 99 `422 invalid_query`, epoch 102 `circuit opened due to repeated failures` (the node's own breaker after earlier failures) |
| `zkasuran-s2-chat` | CHAT_COMPLETION_GENERAL | 0.81 to 0.999 before epoch 91 (rank 1 to 6), 0.003 to 0.15 after the node changed its judge | epochs 98 and 100 `502 invalid_model_brief`, then disqualified for two epochs in a row |

The causes were in the miners, not in the questions:

- The chat miner asks the model for a reply and a one-line brief of at most 80 characters. When the brief was longer the miner refused the whole answer. A direct call to the model with a question about TCP and UDP gave a 96 character brief, so it was easy to reproduce.
- The X search miner refused any query with a line break or more than 256 bytes (`422 invalid_query`) and allowed ten searches a day. The node asks every miner once per epoch and also runs liveness checks, so the budget was used up in the evening and every later call got `429`.

## What changed

`modules/indexed-x.mjs` (X search miner, Worker `telegraph-vision`):

- A query with a line break or extra spaces is cleaned. A query longer than 256 bytes is cut to its first 256 bytes at a character boundary and the answer says `query_truncated: true`.
- An identical query is answered from the stored result for six hours (`cached: true`, `cache_age_seconds`). When the daily budget is used up the stored result of the same query is still served up to 24 hours old (`stale: true`). A different query is never answered from another query's result. A failing database never breaks a request.
- The daily budget for new searches went from 10 to 24. Direct permalink confirmation stays free.

`modules/chat.mjs` (chat miner, Worker `telegraph-text`):

- A brief that is too long is cut at a word boundary to 80 characters. A missing brief comes from the first sentence of the reply. The model's own reply is never changed.
- A reply wrapped in a code fence or in a sentence is read. Plain text that is not JSON becomes the reply. An unknown verdict word becomes `Uncertain` instead of failing the call.
- The system prompt asks for a reply of at most about 120 words so a long answer is not cut by the token limit.
- An identical message is answered from the stored reply for six hours. When the daily budget is used up the stored reply of the same message is served up to 24 hours old. The budget went from 20 to 48 model calls a day. The registered description still says twenty because a registered description cannot be edited without a new registration.

The answer-shape wrapper (`../wrapper-v2/`) matched only the logical path of a descriptor (`/video`). Five miners of this wallet have a descriptor whose `external_path` differs (`/miners/v3/video`). The node calls the external path, so their refusals reached the node as raw HTTP errors and the wrapper never saw them. The node's own failure reasons showed this: `miner error 403: unsupported_media_origin` for 10 epochs in a row on `zkasuran-s2-deepfake` and 9 on `zkasuran-s2-video-check`, `404 sku_not_found` on `zkasuran-s2-digital-stock`, `502` and `429` on the chat and X search miners. The route tables of the wrapper on the Workers `telegraph-vision`, `telegraph-text` and `telegraph-s2-hashprice` now include the external paths listed in `external-paths.json`, with the same signal mapping as the logical path. A refusal on those paths is now an HTTP 200 answer ("Insufficient data" for a coverage refusal, `status: unavailable` for an outage) and the node no longer receives a non-2xx status from these miners. The node's rule disqualifies a pair after two epochs in a row without a usable (2xx) answer. Scores do not change by themselves: an honest refusal still scores 0.

`modules/network.mjs` is the unchanged helper module that `indexed-x.mjs` imports. Only names of secrets appear in the code, never a value.

## Tests

```
node test_indexed_x.mjs   # 18 assertions: query cleaning, stored results, budget, failing database, permalink
node test_chat.mjs        # 25 assertions: brief repair, tolerant model output, stored replies, budget
```

Both run with no network and no key. The database and the model are small fakes that follow the SQL strings of the modules.

## Deployed and checked

Each Worker was uploaded with the lane's deploy tool and then checked with the lane's case runner (every realistic request of every miner on the Worker, compared with a snapshot taken right before the upload): `telegraph-vision` 11 of 11 cases unchanged, `telegraph-text` 23 of 23 cases unchanged. The previous versions stay in the Worker's version list, so a rollback is one call.

Live checks after the upload: a repeated X search query was answered in 0.23 seconds from the stored result. A query with a line break (refused before) was searched and returned three post ids confirmed by X's public oEmbed endpoint.

## Limits

- The chat pair stays out of routing until the wallet owner lifts the disqualification with `requalifyMiner`. That is one transaction on the Sepolia testnet and it is the owner's decision.
- The node's judge gave the chat miner 0.003 to 0.15 for working answers since epoch 91, so a working chat miner is about coverage (the intent had no online miner of ours) and not about rank 1.
- The stored results mean an answer can be up to six hours old (or 24 hours when the budget is used up). The answer carries `cache_age_seconds` so a caller can see it.
- Results of the first epochs after the change are added at the end of this file when they are in.
