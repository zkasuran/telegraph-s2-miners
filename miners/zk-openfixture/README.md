# OpenFixture Historical Football Results

Registration `6085`, slug `zk-openfixture`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exact dated completed men's football league games from CC0 OpenFootball records, independently maintained from ESPN, TheSportsDB and OpenLigaDB. Covers the English Premier League, Bundesliga, LaLiga, Serie A and Ligue 1 where a final is recorded. Returns source home/away orientation, integer final scores, winner or draw, date, source URL and honest dataset fetch time. Serves GAME_RESULT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-openfixture.margyn.workers.dev/result?game=Lakers+vs+Celtics+2024-01-15" 2. Expect HTTP 200 and JSON with fields answered_at, as_of, away_score, away_team, date, error. 3. Through Telegraph the node routes GAME_RESULT questions to this miner (registration 6085, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6085 (zk-openfixture) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAME_RESULT: rank 10, score 0.0011, epoch 136. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields answered_at, as_of, away_score, away_team, date, error. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAME_RESULT) was disqualified up to epoch 72 after the miner refused a question with LEAGUE_REQUIRED. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-07: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-openfixture.

## Where the code is

The Worker that serves this miner is `telegraph-s2-openfixture`. Its bundled modules are in `../../workers/telegraph-s2-openfixture/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8959fe9b1e19b8dd1d84afe1066aadff42dd85d7/s2/zk-openfixture.yaml.
