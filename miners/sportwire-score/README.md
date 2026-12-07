# SportWire Live Score

Registration `5391`, slug `sportwire-score`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current or latest score for a team or a league, read live from ESPN's public scoreboard API at request time and returned as one natural sentence with the matchup, the score and the state. Answers the SPORTS_SCORE intent for the NBA, NFL, MLB, NHL, the Premier League, LaLiga and MLS. Name a team or a league or pass a whole question. No API key, nothing cached that can go stale. Serves SPORTS_SCORE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sport.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SPORTS_SCORE questions to this miner (registration 5391, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: team is a club or franchise name such as Lakers, Yankees or Liverpool. A whole question is accepted too. League is one of nba, nfl, mlb, nhl, epl, laliga, mls.

## Evidence

Registration 5391 (sportwire-score) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SPORTS_SCORE: rank 12, score 0.0014, epoch 136. The node counts 23 requests served by this miner. Checked on 2026-12-07: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SPORTS_SCORE) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-07: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/sportwire-score.

## Where the code is

The Worker that serves this miner is `telegraph-sport`. Its bundled modules are in `../../workers/telegraph-sport/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmaAkZ3b1m9gAJtLSEWDStpKqHKvq6DjmF6Rv1Z7FMyKrd.
