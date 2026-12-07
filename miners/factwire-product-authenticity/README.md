# Product authenticity assessment

Registration `4420`, slug `factwire-product-authenticity`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Judges whether a product is authentic from its identifiers, regulator notices and listing evidence. It reads NAFDAC public alerts and checks the batch against the notice text. It validates GTIN and EAN barcode check digits and GS1 prefixes. For consumer goods it weighs price, seller, packaging and sales channel. Serves PRODUCT_AUTHENTICITY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/product-authenticity?item=What+is+the+capital+of+France%3F&listing=What+is+the+capital+of+France%3F&product=3017620422003&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes PRODUCT_AUTHENTICITY questions to this miner (registration 4420, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4420 (factwire-product-authenticity) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PRODUCT_AUTHENTICITY: rank 2, score 0.2633, epoch 139. The node counts 8 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-product-authenticity.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/factwire-product-authenticity.yaml.
