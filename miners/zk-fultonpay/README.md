# FultonPay Public Invoice Verification

Registration `914731`, slug `zk-fultonpay`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks a real public Fulton County vendor invoice against the county's official CC BY 4.0 payment ledger. Confirms an exact invoice/vendor match only with one positive payment record marked Paid and consistent invoice, disbursement and clearance dates. Unsupported private orders, pending or cancelled payments and ambiguous invoice IDs remain unknown. Uses no language model or API key. Serves COMMERCE_PURCHASE_VERIFY. Mission fit: Consumer Automation (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-fultonpay.margyn.workers.dev/verify?order_id=1001&merchant=Acme+Corporation" 2. Expect HTTP 200 and JSON with fields as_of, as_of_basis, attribution, generated_at, intent, licence. 3. Through Telegraph the node routes COMMERCE_PURCHASE_VERIFY questions to this miner (registration 914731, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 914731 (zk-fultonpay) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: COMMERCE_PURCHASE_VERIFY: rank 5, score 0.1474, epoch 87. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, as_of_basis, attribution, generated_at, intent, licence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fultonpay.

## Where the code is

The Worker that serves this miner is `telegraph-s2-fultonpay`. Its bundled modules are in `../../workers/telegraph-s2-fultonpay/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c25140ecd82350da510107fb3069b8d3b67fd180/s2/zk-fultonpay.yaml.
