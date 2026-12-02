# FactWire Product Authenticity

Registration `4420`, slug `factwire-product-authenticity`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Authenticity assessment for a described product or listing, produced by a language model at request time. Send the product or the whole question and the miner returns a verdict (likely genuine, likely counterfeit or uncertain) with one or two sentences naming the signals, for example a price far below retail, an unauthorized seller, a missing serial number or hologram, packaging or logo errors or a grey market import. Serves PRODUCT_AUTHENTICITY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes PRODUCT_AUTHENTICITY questions to this miner (registration 4420, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: product is the product or listing to assess. Passing the whole question verbatim works too. A single item, not a batch.

## Evidence

Registration 4420 (factwire-product-authenticity) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PRODUCT_AUTHENTICITY: rank 3, score 0.9493, epoch 103. The node counts 7 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-product-authenticity.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-factwire-miner/main/factwire-product-authenticity.yaml.
