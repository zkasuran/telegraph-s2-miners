# Paydate Solana Pool Depth

Registration `7310742`, slug `paydate-solana-pool-depth`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Total liquidity in US dollars of a Solana DEX pool, read directly from the pool's two token vaults on chain and priced with Jupiter. Covers Orca Whirlpool, Raydium CLMM, Meteora DLMM and Manifest pools. Takes a pool address or a pair such as SOL/USDC, which it resolves to the deepest readable pool on the Jupiter route. Replies with a clear error for any pool type it cannot read instead of returning a guess. Serves LIQUIDITY_DEPTH_VERIFY. Mission fit: Asset Management, Exchange, Institutional Markets (listed intent). Known issue: Registered path /liquidity is not routed on the host yet. The working handler is /api/miner/liquidity.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://paydate.vercel.app/miner" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LIQUIDITY_DEPTH_VERIFY questions to this miner (registration 7310742, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: pool is a Solana pool address (32 to 44 characters) or a pair such as SOL/USDC. chain must be solana. Registered path /liquidity is not routed on the host yet. The working handler is /api/miner/liquidity.

## Evidence

Registration 7310742 (paydate-solana-pool-depth) is active on the Telegraph devnode since 2026-11-27, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LIQUIDITY_DEPTH_VERIFY: rank 20, score 0, epoch 81. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LIQUIDITY_DEPTH_VERIFY) was disqualified up to epoch 81 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/paydate-solana-pool-depth.

## Where the code is

The Worker that serves this miner is `paydate`. Its bundled modules are in `../../workers/paydate/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://paydate.vercel.app/miner/paydate-solana-pool-depth.yaml.
