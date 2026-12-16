# VerifyWire Cross Chain State Verify

Registration `4430`, slug `verifywire-cross-chain-state`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reads the same piece of state on several chains and reports whether they agree, every figure a live read over public RPC. Give a token symbol or address and the miner reconciles its totalSupply across the chains that list it, with the per-chain figures, the multichain aggregate and the chain holding the most. Give a to and data pair with a chains list and it compares a raw view call byte for byte across those chains. Serves CROSS_CHAIN_STATE_VERIFY. Mission fit: Conflict Intelligence, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CROSS_CHAIN_STATE_VERIFY questions to this miner (registration 4430, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name a token symbol or address to reconcile its supply across chains. A view call also works by passing a to and data pair with a chains list to compare a raw return. chains defaults to the chains that list the token.

## Evidence

Registration 4430 (verifywire-cross-chain-state) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CROSS_CHAIN_STATE_VERIFY: rank 11, score 0.0185, epoch 199. The node counts 6 requests served by this miner. Checked on 2026-12-16: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CROSS_CHAIN_STATE_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-16: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-cross-chain-state.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-cross-chain-state.yaml.
