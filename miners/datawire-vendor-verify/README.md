# Vendor registration check

Registration `4474`, slug `datawire-vendor-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks a vendor in primary registries. The GLEIF Global LEI Index supplies the LEI, legal name, jurisdiction, status and address. EU VIES validates VAT numbers. Serves VENDOR_VERIFY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/vendor-verify?lei=What+is+the+capital+of+France%3F&name=Rosneft&vendor=Acme+Corporation" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes VENDOR_VERIFY questions to this miner (registration 4474, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4474 (datawire-vendor-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VENDOR_VERIFY: rank 15, score 0.0023, epoch 136. The node counts 8 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/datawire-vendor-verify.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/datawire-vendor-verify.yaml.
