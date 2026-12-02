# DataWire Corporate Registry Lookup

Registration `4471`, slug `datawire-corporate-registry-lookup`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A company's registered legal identity, read live at request time from the Global LEI Index. A legal name or a Legal Entity Identifier returns the registered legal name, the legal jurisdiction, the entity status, the registration status and the registered address. A US ticker with no LEI match falls back to the SEC EDGAR registrant record. Answers CORPORATE_REGISTRY_LOOKUP. No API key. Serves CORPORATE_REGISTRY_LOOKUP. Mission fit: Asset Management, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CORPORATE_REGISTRY_LOOKUP questions to this miner (registration 4471, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name is a company legal name, lei is a 20 character Legal Entity Identifier and ticker is a stock symbol. A whole question is accepted too.

## Evidence

Registration 4471 (datawire-corporate-registry-lookup) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CORPORATE_REGISTRY_LOOKUP: rank 15, score 0.1427, epoch 102. The node counts 378 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/datawire-corporate-registry-lookup.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/datawire-corporate-registry-lookup.yaml.
