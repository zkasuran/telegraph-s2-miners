# DataWire B2B Identity Enrichment

Registration `4495`, slug `datawire-b2b-identity-enrichment`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Enrich a business identity, read live at request time from the Global LEI Index. A legal name or a Legal Entity Identifier returns the registered legal name, the LEI, the jurisdiction, the entity status and category, the legal form, the registered and headquarters addresses, the LEI registration status, the ultimate parent entity when one is reported and linked identifiers such as BIC, OpenCorporates and S&P Global IDs. Serves B2B_IDENTITY_ENRICHMENT. Mission fit: Institutional Markets, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes B2B_IDENTITY_ENRICHMENT questions to this miner (registration 4495, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name is a company legal name and lei is a 20 character Legal Entity Identifier. A whole question is accepted too.

## Evidence

Registration 4495 (datawire-b2b-identity-enrichment) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: B2B_IDENTITY_ENRICHMENT: rank 10, score 0.0011, epoch 129. The node counts 13 requests served by this miner. Checked on 2026-12-06: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/datawire-b2b-identity-enrichment.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/datawire-b2b-identity-enrichment.yaml.
