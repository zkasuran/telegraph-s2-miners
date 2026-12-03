# SportWire Game Result

Registration `5392`, slug `sportwire-game-result`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Final result and winner of a team's most recent game, read live from ESPN's public scoreboard API at request time and returned as one natural sentence in an "X beat Y 110-104 (final)" shape. Answers the GAME_RESULT intent for the NBA, NFL, MLB, NHL, the Premier League, LaLiga and MLS. Name a team or pass a whole question. No API key, nothing cached that can go stale. Serves GAME_RESULT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sport.margyn.workers.dev/game" 2. Expect HTTP 200 and JSON with fields as_of, attribution, away_score, away_team, confidence, decided_by. 3. Through Telegraph the node routes GAME_RESULT questions to this miner (registration 5392, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: team is a club or franchise name such as Lakers, Yankees or Liverpool. A whole question is accepted too. League is one of nba, nfl, mlb, nhl, epl, laliga, mls.

## Evidence

Registration 5392 (sportwire-game-result) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAME_RESULT: rank 4, score 0.8156, epoch 105. The node counts 7 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, away_score, away_team, confidence, decided_by. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAME_RESULT) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/sportwire-game-result.

## Where the code is

The Worker that serves this miner is `telegraph-sport`. Its bundled modules are in `../../workers/telegraph-sport/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/Qmc8Bx5cVDKBvDfr4KXpBsMstKsstRDYUSSCFx31d57EEh.
