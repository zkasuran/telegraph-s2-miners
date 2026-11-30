# DataWire Norway and Finland Domestic VAT Registry

Registration `73110605`, slug `zk-vat-nofi`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed domestic VAT registration checks for Norwegian NO organization numbers and Finnish FI VAT numbers, using official BRREG and PRH/YTJ records. Returns the registry's VAT validity, legal name, address and source timestamp. The Finnish check is domestic VAT-liability registration, not VIES cross-border validity. Serves VENDOR_VERIFY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/vendor-verify?vendor=Acme+Corporation&vat_number=FI01120389" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, field_provenance, found, identity_match. 3. Through Telegraph the node routes VENDOR_VERIFY questions to this miner (registration 73110605, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73110605 (zk-vat-nofi) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, field_provenance, found, identity_match. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vat-nofi.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5c94a918b34135e58ea4611a2e38049ffb0c85d3/s2/zk-vat-nofi.yaml.
