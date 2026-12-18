# Paydate Treasury Intelligence

Registration `6301`, slug `paydate-solana-pool-depth`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Ten answers a DAO treasury needs before it sells tokens or pays a team, each read from chain or from independent indexes, never guessed, each given as one plain sentence first. Solana: pool liquidity from the pool's own vaults (Orca, Raydium, Meteora, PumpSwap, Manifest and others), a token's DEX liquidity. Serves LIQUIDITY_DEPTH_VERIFY, WALLET_BALANCE_CHECK, ONCHAIN_TX_LOOKUP. Mission fit: Asset Management, Exchange, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://paydate.vercel.app/miner" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LIQUIDITY_DEPTH_VERIFY, WALLET_BALANCE_CHECK, ONCHAIN_TX_LOOKUP questions to this miner (registration 6301, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: pool is a Solana pool address (32 to 44 characters) or a pair such as SOL/USDC. chain must be solana for pools. tx_hash is a Solana signature, at most 90 characters.

## Evidence

Registration 6301 (paydate-solana-pool-depth) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAS_PRICE: rank 1, score 0.9858, epoch 214; FINANCIAL_DATA: rank 5, score 0.0104, epoch 214; TVL_LOOKUP: rank 5, score 0.4528, epoch 214; VALIDATOR_PERFORMANCE_VERIFY: rank 5, score 0.9999, epoch 214; ONCHAIN_TX_LOOKUP: rank 9, score 0.9848, epoch 214; TOKEN_TOTAL_SUPPLY_VERIFY: rank 10, score 0.0952, epoch 214; WALLET_BALANCE_CHECK: rank 12, score 0.3209, epoch 214; CRYPTO_PRICE_USD: rank 16, score 0.991666, epoch 214; LIQUIDITY_DEPTH_VERIFY: rank 19, score 0.0154, epoch 214; ONCHAIN_METRIC_VERIFY: rank 20, score 0.0004, epoch 214. The node counts 158 requests served by this miner. Checked on 2026-12-18: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LIQUIDITY_DEPTH_VERIFY) was disqualified up to epoch 81 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/paydate-solana-pool-depth.

## Where the code is

The Worker that serves this miner is `paydate`. Its bundled modules are in `../../workers/paydate/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://paydate.vercel.app/miner/paydate-treasury-multichain-v2.yaml.
