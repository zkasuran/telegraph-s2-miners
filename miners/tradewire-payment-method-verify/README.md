# TradeWire Payment Method Verify

Registration `4492`, slug `tradewire-payment-method-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify a payment card number. The card network is read from the published ISO/IEC 7812 issuer identification ranges, the Luhn checksum is computed and the length is checked against the network's own rules, so the network, validity and length are facts that need no API key. Issuer bank, funding type and country are added from the open BIN List dataset (CC BY 4.0) when it is loaded into the optional KV namespace. Serves PAYMENT_METHOD_VERIFY. Mission fit: Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes PAYMENT_METHOD_VERIFY questions to this miner (registration 4492, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: card is a 12 to 19 digit payment card number. A whole question containing the number is accepted too.

## Evidence

Registration 4492 (tradewire-payment-method-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PAYMENT_METHOD_VERIFY: rank 2, score 0.0934, epoch 102. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-payment-method-verify.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tradewire-payment-method-verify.yaml.
