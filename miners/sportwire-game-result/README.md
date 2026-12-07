# Final game scores

Registration `5392`, slug `sportwire-game-result`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Final scores of games between two named teams on a date, read from the ESPN scoreboards of the NFL, NBA, MLB, NHL, WNBA, college leagues and the major soccer leagues and cups. Serves GAME_RESULT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/game" 2. Expect HTTP 200 and JSON with fields as_of, attribution, away_score, away_team, confidence, decided_by. 3. Through Telegraph the node routes GAME_RESULT questions to this miner (registration 5392, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5392 (sportwire-game-result) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAME_RESULT: rank 1, score 0.9963, epoch 136. The node counts 14 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields as_of, attribution, away_score, away_team, confidence, decided_by. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAME_RESULT) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/sportwire-game-result.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/sportwire-game-result.yaml.
