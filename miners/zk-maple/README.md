# Maple Canadian Sanctions Evidence

Registration `711637`, slug `zk-maple`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Independent, keyless screening against Global Affairs Canada's consolidated autonomous SEMA/JVCFOA sanctions list, including listed individuals, entities, vessels and publisher aliases. Uses the Canadian government XML rather than an OFAC mirror or another miner. Deterministic token alignment handles omitted middle names, name order, accents and close spelling. Serves SANCTIONS_SCREENING_MATCH. Mission fit: Commodities, Conflict Intelligence, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-maple.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SANCTIONS_SCREENING_MATCH questions to this miner (registration 711637, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Name must be at most 256 UTF-8 bytes.

## Evidence

Registration 711637 (zk-maple) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SANCTIONS_SCREENING_MATCH: rank 26, score 0, epoch 68. The node counts 35 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SANCTIONS_SCREENING_MATCH) was disqualified up to epoch 68 after the miner refused a question with stale_source. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-maple.

## Where the code is

The Worker that serves this miner is `telegraph-s2-maple`. Its bundled modules are in `../../workers/telegraph-s2-maple/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ae6250fab28f02c5f2e97c6c682ecbd283033408/s2/zk-maple.yaml.
