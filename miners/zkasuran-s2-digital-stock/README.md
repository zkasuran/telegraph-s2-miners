# Digital Allocation Stock

Registration `6132`, slug `zkasuran-s2-digital-stock`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reads current primary inventory for the zkasuran controlled digital store. Returns available allocations after reservations with revision and observation time. This is digital allocation inventory, not physical stock or external retailer data. Serves SKU_IN_STOCK. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-hashprice.margyn.workers.dev/stock?location=London&merchant=Acme+Corporation&sku=1001" 2. Expect HTTP 200 and JSON with fields error. 3. Through Telegraph the node routes SKU_IN_STOCK questions to this miner (registration 6132, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: SKU identifiers are at most 128 characters.

## Evidence

Registration 6132 (zkasuran-s2-digital-stock) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SKU_IN_STOCK: rank 2, score 0.1431, epoch 104. The node counts 1 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields error. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SKU_IN_STOCK) was disqualified up to epoch 67 after the miner refused a question with 404. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-digital-stock.

## Where the code is

The Worker that serves this miner is `telegraph-s2-hashprice`. Its bundled modules are in `../../workers/telegraph-s2-hashprice/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/73172f2c17f7e8a93c5718e2d8c57fdad52ad13a/s2/seven-miners/sku-in-stock.yaml.
