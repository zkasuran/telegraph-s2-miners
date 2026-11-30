# SportWire Verified Scores

Registration `73737`, slug `zk-scoreproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-derived sports scores with date, teams, units, finality and attribution. Exact NFL gameday scoreboards and source-resolved latest completed NFL results are independently corroborated using nflverse and Wikipedia season tables. Also serves the deployed licensed Bundesliga, NHL and historical finals routes. Serves SPORTS_SCORE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sport.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SPORTS_SCORE questions to this miner (registration 73737, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73737 (zk-scoreproof) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SPORTS_SCORE: rank 17, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-scoreproof.

## Where the code is

The Worker that serves this miner is `telegraph-sport`. Its bundled modules are in `../../workers/telegraph-sport/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f3ab66480613f777d44d6d098ec1fd94c91f4e3a/s2/zk-scoreproof.yaml.
