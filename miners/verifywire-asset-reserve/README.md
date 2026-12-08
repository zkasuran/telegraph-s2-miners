# VerifyWire Asset Reserve Attestation

Registration `5936`, slug `verifywire-asset-reserve`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks that a token's reserve covers its supply, both figures read on-chain, so the ratio is reproducible by anyone. The clean case is a wrapped native coin: WETH holds ETH one for one in its own contract, so the reserve is the contract's native balance and the supply is totalSupply(). A caller can also name an external custodian with a reserve token, for an asset backed off its own contract. Serves ASSET_RESERVE_ATTESTATION. Mission fit: Asset Management, Exchange, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes ASSET_RESERVE_ATTESTATION questions to this miner (registration 5936, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name a wrapped-native token (WETH, WMATIC) by symbol or address. A custodian path also works by naming a token plus a reserve custodian address with a reserveToken. chain defaults to ethereum and the token defaults to the wrapped native coin.

## Evidence

Registration 5936 (verifywire-asset-reserve) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ASSET_RESERVE_ATTESTATION: rank 11, score 0.0014, epoch 141. The node counts 9 requests served by this miner. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (ASSET_RESERVE_ATTESTATION) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-asset-reserve.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-asset-reserve.yaml.
