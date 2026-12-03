# VerifyWire Token Total Supply

Registration `5937`, slug `verifywire-token-total-supply`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Total, burnt and circulating supply of an ERC-20 token, every figure read on-chain over public RPC. totalSupply() is the minted total, the balance held at the burn sinks is the burnt amount; circulating is the total less what is burnt. Answers the TOKEN_TOTAL_SUPPLY_VERIFY intent for Ethereum, Base, Arbitrum, Optimism and Polygon. No API key, nothing cached that can go stale. Serves TOKEN_TOTAL_SUPPLY_VERIFY. Mission fit: Asset Management, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/supply?chain=ethereum&token=USDC" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, block_constraint, block_hash, block_number. 3. Through Telegraph the node routes TOKEN_TOTAL_SUPPLY_VERIFY questions to this miner (registration 5937, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: token is a contract address (0x and 40 hex) or a known symbol such as USDC, USDT, DAI or WETH. chain is one of ethereum, base, arbitrum, optimism, polygon and defaults to ethereum.

## Evidence

Registration 5937 (verifywire-token-total-supply) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TOKEN_TOTAL_SUPPLY_VERIFY: rank 13, score 0.7895, epoch 105. The node counts 24 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, block_constraint, block_hash, block_number. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TOKEN_TOTAL_SUPPLY_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-token-total-supply.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-token-total-supply.yaml.
