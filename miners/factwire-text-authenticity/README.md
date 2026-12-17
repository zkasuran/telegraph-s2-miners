# Quote and text authenticity check

Registration `4407`, slug `factwire-text-authenticity`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Judges whether a text, quotation or document is authentic, misattributed or fabricated. It searches Wikiquote, Wikisource and Wikipedia for the exact wording and checks DOIs against Crossref. Serves TEXT_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/authenticity?passage=What+is+the+capital+of+France%3F&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TEXT_AUTHENTICITY_CHECK questions to this miner (registration 4407, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4407 (factwire-text-authenticity) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_AUTHENTICITY_CHECK: rank 11, score 0.0039, epoch 208. The node counts 3 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-text-authenticity.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/factwire-text-authenticity.yaml.
