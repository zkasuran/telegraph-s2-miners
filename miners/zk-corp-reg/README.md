# ZK Corporate Registry, Exact Identity and Status

Registration `77393`, slug `zk-corp-reg`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live legal identity from GLEIF, with exact legal-name/identifier and jurisdiction checks. Keeps entity status separate from LEI renewal status. Cross-checks supported national profiles at Companies House, Norway's Enhetsregisteret and France's Annuaire des Entreprises by registration identifier. Returns an undetermined verdict for ambiguity, mismatched jurisdictions, conflicting sources or unavailable data. Serves CORPORATE_REGISTRY_LOOKUP. Mission fit: Asset Management, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/company?company=Apple+Inc&jurisdiction=GB" 2. Expect HTTP 200 and JSON with fields active, as_of, attribution, candidates, confidence, found. 3. Through Telegraph the node routes CORPORATE_REGISTRY_LOOKUP questions to this miner (registration 77393, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77393 (zk-corp-reg) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CORPORATE_REGISTRY_LOOKUP: rank 13, score 0.3839, epoch 85. The node counts 197 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields active, as_of, attribution, candidates, confidence, found. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-corp-reg.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/28962dd4c3aadd31ed23dd3a179146aff992bd8d/s2/zk-corp-reg.yaml.
