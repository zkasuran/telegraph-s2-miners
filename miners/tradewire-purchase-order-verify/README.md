# Purchase order and supplier match

Registration `4493`, slug `tradewire-purchase-order-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Matches a purchase order number and supplier against the register rows given in the request, comparing the literal supplier strings and quoting the matching row. Serves PURCHASE_ORDER_VERIFY. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/po-verify?query=climate+change&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields amount, answered_from, as_of, attribution, checks_passed, disclaimer. 3. Through Telegraph the node routes PURCHASE_ORDER_VERIFY questions to this miner (registration 4493, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4493 (tradewire-purchase-order-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PURCHASE_ORDER_VERIFY: rank 1, score 0.9988, epoch 214. The node counts 4 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields amount, answered_from, as_of, attribution, checks_passed, disclaimer. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-purchase-order-verify.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/tradewire-purchase-order-verify.yaml.
