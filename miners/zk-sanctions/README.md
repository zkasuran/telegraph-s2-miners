# Sanctions Name Evidence

Registration `710637`, slug `zk-sanctions`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless name screening from official OFAC SDN and non-SDN snapshots with published dates, plus UK entity designations. Returns listed names, aliases, program tags and explainable similarity scores. A name match needs identity review and a negative is not sanctions clearance. Serves SANCTIONS_SCREENING_MATCH. Mission fit: Commodities, Conflict Intelligence, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-sanctions.margyn.workers.dev/screen?name=Rosneft" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, confidence, limits, lists. 3. Through Telegraph the node routes SANCTIONS_SCREENING_MATCH questions to this miner (registration 710637, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Name must be at most 256 UTF-8 bytes.

## Evidence

Registration 710637 (zk-sanctions) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SANCTIONS_SCREENING_MATCH: rank 5, score 0.1635, epoch 87. The node counts 2917 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 238 calls to it and 238 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, confidence, limits, lists. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sanctions.

## Where the code is

The Worker that serves this miner is `telegraph-s2-sanctions`. Its bundled modules are in `../../workers/telegraph-s2-sanctions/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7d3634546f21a37f3b480ac68679e0ec18d77f88/s2/zk-sanctions.yaml.
