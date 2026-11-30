# ZK Wiki Local and Linked Global Bot Declarations

Registration `731068`, slug `zk-wikibot-global`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fetch one Wikimedia account's explicit local bot registration or its global-bot registration after verifying the local account is attached to the identical CentralAuth ID. A bot verdict means registered automation only. Global registration does not establish local editing permissions, current activity, maliciousness or a calibrated probability. Serves SOCIAL_BOT_DETECTION. Mission fit: Conflict Intelligence, Consumer Platform, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/bot-detect?account=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FUser%3AJimbo_Wales" 2. Expect HTTP 200 and JSON with fields account, answered_from, as_of, attribution, bot_score, bot_score_status. 3. Through Telegraph the node routes SOCIAL_BOT_DETECTION questions to this miner (registration 731068, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731068 (zk-wikibot-global) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SOCIAL_BOT_DETECTION: rank 4, score 0.9147, epoch 67. The node counts 7 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields account, answered_from, as_of, attribution, bot_score, bot_score_status. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wikibot-global.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ab692702e0d1d015b5017e402e5da392b97ecc59/s2/zk-wikibot-global.yaml.
