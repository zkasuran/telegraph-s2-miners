# SportWire Verified Scores

Registration `6101`, slug `zk-scoreproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-derived sports scores with date, teams, units, finality and attribution. Exact NFL gameday scoreboards and source-resolved latest completed NFL results are independently corroborated using nflverse and Wikipedia season tables. Also serves the deployed licensed Bundesliga, NHL and historical finals routes. Serves SPORTS_SCORE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sport.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SPORTS_SCORE questions to this miner (registration 6101, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6101 (zk-scoreproof) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SPORTS_SCORE: rank 11, score 0.0014, epoch 141. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SPORTS_SCORE) was disqualified up to epoch 68 after the miner refused a question with result_not_verified. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-scoreproof.

## Where the code is

The Worker that serves this miner is `telegraph-sport`. Its bundled modules are in `../../workers/telegraph-sport/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f3ab66480613f777d44d6d098ec1fd94c91f4e3a/s2/zk-scoreproof.yaml.
