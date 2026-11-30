# DataWire Domestic VAT Registries and German Syntax Rejection

Registration `73110660`, slug `zk-vat-syntax`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Check Norwegian, Finnish and Polish domestic VAT registration using the official BRREG, PRH/YTJ and MF/KAS sources. Structurally invalid German DE identifiers receive valid=false from the published ISO 7064 MOD 11,10 rule. A passing German checksum is not registration evidence and returns HTTP422 without a validity Boolean. Registry names and addresses are returned only when actually supplied by the applicable register. Serves VENDOR_VERIFY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/vendor-verify?vendor=Acme+Corporation&vat_number=FI01120389" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, field_provenance, found, identity_match. 3. Through Telegraph the node routes VENDOR_VERIFY questions to this miner (registration 73110660, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73110660 (zk-vat-syntax) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VENDOR_VERIFY: rank 17, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, field_provenance, found, identity_match. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vat-syntax.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6005176bb8060029c84326beefbdedd6d3eea0b6/s2/zk-vat-syntax.yaml.
