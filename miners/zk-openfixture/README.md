# OpenFixture Historical Football Results

Registration `73186`, slug `zk-openfixture`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exact dated completed men's football league games from CC0 OpenFootball records, independently maintained from ESPN, TheSportsDB and OpenLigaDB. Covers the English Premier League, Bundesliga, LaLiga, Serie A and Ligue 1 where a final is recorded. Returns source home/away orientation, integer final scores, winner or draw, date, source URL and honest dataset fetch time. Serves GAME_RESULT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-openfixture.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes GAME_RESULT questions to this miner (registration 73186, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73186 (zk-openfixture) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAME_RESULT: rank 7, score 0, epoch 72. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAME_RESULT) was disqualified up to epoch 72 after the miner refused a question with LEAGUE_REQUIRED. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-openfixture.

## Where the code is

The Worker that serves this miner is `telegraph-s2-openfixture`. Its bundled modules are in `../../workers/telegraph-s2-openfixture/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8959fe9b1e19b8dd1d84afe1066aadff42dd85d7/s2/zk-openfixture.yaml.
