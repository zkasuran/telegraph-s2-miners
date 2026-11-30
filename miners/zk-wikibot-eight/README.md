# ZK Wiki Registered Automation, Eight Projects

Registration `731060`, slug `zk-wikibot-eight`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Check one Wikimedia account's public project-local bot-group membership. Supports English, German, French, Spanish, Italian, Portuguese and Dutch Wikipedia and Wikimedia Commons. A bot verdict means declared registered automation, not maliciousness, activity or behavioural bot probability. Missing flags, unsupported accounts and unavailable sources are inconclusive. No model-generated labels or probabilities. Serves SOCIAL_BOT_DETECTION. Mission fit: Conflict Intelligence, Consumer Platform, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/bot-detect?account=https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FUser%3AJimbo_Wales" 2. Expect HTTP 200 and JSON with fields account, answered_from, as_of, attribution, bot_score, bot_score_status. 3. Through Telegraph the node routes SOCIAL_BOT_DETECTION questions to this miner (registration 731060, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731060 (zk-wikibot-eight) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SOCIAL_BOT_DETECTION: rank 2, score 0.2062, epoch 72. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields account, answered_from, as_of, attribution, bot_score, bot_score_status. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wikibot-eight.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/373fb10f617cef8b4426afa16d4e1c5e0a98a000/s2/zk-wikibot-eight.yaml.
