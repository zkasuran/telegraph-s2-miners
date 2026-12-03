# ZK Official Sanctions Name Match

Registration `5267`, slug `zk-sanctionsliteral`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed screening of complete published names, aliases, wallets and IMO identifiers against official US OFAC SDN and Non-SDN, UK FCDO, EU and Canadian autonomous lists. Literal semicolon-separated Canadian aliases, order-independent bounded typo review, conservative person-only middle-name omission review, native canonical fields and explicit source freshness. Serves SANCTIONS_SCREENING_MATCH. Mission fit: Commodities, Conflict Intelligence, Exchange (listed intent). Known issue: The compiled sanctions data is older than an official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-sanctionsplus.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SANCTIONS_SCREENING_MATCH questions to this miner (registration 5267, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The compiled sanctions data is older than an official list, so the miner refuses with source_changed until it is rebuilt. The refusal is sent as an HTTP 200 answer with status unavailable (the original status 503 is kept in the body).

## Evidence

Registration 5267 (zk-sanctionsliteral) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SANCTIONS_SCREENING_MATCH: rank 20, score 0.0349, epoch 108. The node counts 15 requests served by this miner. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SANCTIONS_SCREENING_MATCH) was disqualified up to epoch 68 after the miner refused a question with source_changed. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sanctionsliteral.

## Where the code is

The Worker that serves this miner is `telegraph-s2-sanctionsplus`. Its bundled modules are in `../../workers/telegraph-s2-sanctionsplus/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8cf87b012db8e8c6f8f3e5a0118ae7334d90bf0a/s2/zk-sanctionsliteral.yaml.
