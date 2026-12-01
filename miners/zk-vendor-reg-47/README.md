# ZK Public Vendor Registration

Registration `73110747`, slug `zk-vendor-reg-47`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed domestic registration checks for caller-supplied Norwegian, Finnish or Polish tax identifiers. Reads national register evidence and reports the actual registration Boolean with registered name and address. A false VAT registration result stays false. Unsupported identifiers and source outages produce no invented validity. VAT registration is not a sanctions, ownership or legal-clearance determination. Serves VENDOR_VERIFY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/vendor-verify?vendor=Acme+Corporation&vat_number=FI01120389" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, field_provenance, found, identity_match. 3. Through Telegraph the node routes VENDOR_VERIFY questions to this miner (registration 73110747, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73110747 (zk-vendor-reg-47) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VENDOR_VERIFY: rank 18, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, field_provenance, found, identity_match. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (VENDOR_VERIFY) was disqualified up to epoch 68 after the miner refused a question with unsupported_identifier. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vendor-reg-47.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/33bda7d63fcf67cd35dde8c7aa35f0b102cab9ff/s2/zk-vendor-reg-47.yaml.
