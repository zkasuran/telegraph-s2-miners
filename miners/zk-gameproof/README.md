# SportWire Verified Historical Game Result

Registration `5050`, slug `zk-gameproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Structured historical game results from licensed public records. Supports individual NBA Finals games by year and game number or exact date and exact dated fixtures in OpenLigaDB's Bundesliga, DFB-Pokal, Premier League and LaLiga records. Both full football team names are required. Returns recorded home and away final scores, winner and date, with attribution. Serves GAME_RESULT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sport.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes GAME_RESULT questions to this miner (registration 5050, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5050 (zk-gameproof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAME_RESULT: rank 5, score 0.9997, epoch 142. The node counts 14 requests served by this miner. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAME_RESULT) was disqualified up to epoch 68 after the miner refused a question with unsupported_game. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-gameproof.

## Where the code is

The Worker that serves this miner is `telegraph-sport`. Its bundled modules are in `../../workers/telegraph-sport/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/75a760691a4518fd526f0b698fd1288823f25658/s2/zk-gameproof.yaml.
