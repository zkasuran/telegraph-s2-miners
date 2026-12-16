# IBAN, ABA, card and BIN validity checks

Registration `6340`, slug `0-zk-payment-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Structural checks of payment identifiers by their published algorithms: IBAN (ISO 13616 mod-97 and country length), US ABA routing numbers (3-7-1 checksum), card numbers (Luhn and network length) and BIN lookups (network, issuer, country, type). Answers yes or no first when asked. Serves PAYMENT_METHOD_VERIFY. Mission fit: Stablecoin (listed intent). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/payment?bin=What+is+the+capital+of+France%3F&prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes PAYMENT_METHOD_VERIFY questions to this miner (registration 6340, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6340 (0-zk-payment-check) is active on the Telegraph devnode since 2026-12-05, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PAYMENT_METHOD_VERIFY: rank 3, score 0.0284, epoch 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-payment-check.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f7c3770f9df7b15838776a3633519e9513eb8b40/answers/descriptors/0-zk-payment-check.yaml.
