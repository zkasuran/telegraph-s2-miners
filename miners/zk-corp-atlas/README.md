# ZK Corporate Atlas, Live Registry Identity and Status

Registration `5191`, slug `zk-corp-atlas`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exact company-identity and status lookup from Companies House (UK), Bronnoysund (Norway), INSEE Sirene via Annuaire des Entreprises (France) and the global GLEIF LEI index. National identifiers take one upstream request; explicit LEIs in GB, NO and FR are cross-checked against the national record. Missing and ambiguous entities never become false verdicts. Serves CORPORATE_REGISTRY_LOOKUP. Mission fit: Asset Management, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-corp-atlas.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CORPORATE_REGISTRY_LOOKUP questions to this miner (registration 5191, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5191 (zk-corp-atlas) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CORPORATE_REGISTRY_LOOKUP: rank 15, score 0.0047, epoch 135. The node counts 128 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 3 calls to it and 1 succeeded. Checked on 2026-12-07: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-corp-atlas.

## Where the code is

The Worker that serves this miner is `telegraph-s2-corp-atlas`. Its bundled modules are in `../../workers/telegraph-s2-corp-atlas/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9118e406396bc0b88b50487921cbb25794d4354a/s2/zk-corp-atlas.yaml.
