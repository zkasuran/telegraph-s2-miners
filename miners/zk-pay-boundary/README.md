# ZK Payment Method Boundaries

Registration `730403`, slug `zk-pay-boundary`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed six-digit BIN metadata and provider-specific payment-method country/currency documentation checks. Canonical requests use the intent's BIN-only input. Native named-method requests accept explicit Stripe or Adyen context. A BIN cannot establish the full-number checksum described by the intent, so valid remains null. Serves PAYMENT_METHOD_VERIFY. Mission fit: Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/payment-method" 2. Expect HTTP 200 and JSON with fields as_of, card_type, confidence, found, input_kind, intent. 3. Through Telegraph the node routes PAYMENT_METHOD_VERIFY questions to this miner (registration 730403, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 730403 (zk-pay-boundary) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PAYMENT_METHOD_VERIFY: rank 2, score 0.1408, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, card_type, confidence, found, input_kind, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-pay-boundary.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/905abdef0dd9fdeaecde799376fc7cf26a3b80ed/s2/zk-pay-boundary.yaml.
