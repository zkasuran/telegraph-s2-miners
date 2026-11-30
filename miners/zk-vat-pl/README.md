# DataWire Polish Domestic VAT Register

Registration `73110718`, slug `zk-vat-pl`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks Polish corporate domestic VAT registration by PL-prefixed NIP using the official MF/KAS VAT taxpayer register. Returns the source name, address, status, query date and receipt. Czynny is active registration; Niezarejestrowany is not registered. Exempt, absent and unsupported records return an explicit inconclusive response without a validity boolean. Corporate records must carry a KRS identifier. Serves VENDOR_VERIFY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/vendor-verify?vendor=Acme+Corporation&vat_number=FI01120389" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, field_provenance, found, identity_match. 3. Through Telegraph the node routes VENDOR_VERIFY questions to this miner (registration 73110718, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Official MF search API permits 100 requests per day; shared upstream usage also counts.

## Evidence

Registration 73110718 (zk-vat-pl) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, field_provenance, found, identity_match. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vat-pl.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/82147d6d0257eb27769a23ce9b19e4922802ab90/s2/zk-vat-pl.yaml.
