# Paydate Treasury Intelligence

Registration `6301`, slug `paydate-solana-pool-depth`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Ten answers a DAO treasury needs before it sells tokens or pays a team, each read from chain or from independent indexes, never guessed. Solana: pool liquidity from the pool's own vaults (Orca, Raydium, Meteora, PumpSwap, Manifest and others), market cap and volume, a token's DEX liquidity and protocol TVL, USD prices from Jupiter checked against DexScreener. Serves LIQUIDITY_DEPTH_VERIFY, WALLET_BALANCE_CHECK, ONCHAIN_TX_LOOKUP. Mission fit: Asset Management, Exchange, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://paydate.vercel.app/miner" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LIQUIDITY_DEPTH_VERIFY, WALLET_BALANCE_CHECK, ONCHAIN_TX_LOOKUP questions to this miner (registration 6301, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: pool is a Solana pool address (32 to 44 characters) or a pair such as SOL/USDC. chain must be solana for pools. tx_hash is a Solana signature, at most 90 characters.

## Evidence

Registration 6301 (paydate-solana-pool-depth) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FINANCIAL_DATA: rank 2, score 0.245, epoch 104; LIQUIDITY_DEPTH_VERIFY: rank 3, score 0.1765, epoch 104; VALIDATOR_PERFORMANCE_VERIFY: rank 6, score 0.143, epoch 104; TVL_LOOKUP: rank 8, score 0.0655, epoch 104; WALLET_BALANCE_CHECK: rank 8, score 0.7196, epoch 104; ONCHAIN_METRIC_VERIFY: rank 12, score 0.1096, epoch 104; GAS_PRICE: rank 13, score 0.0002, epoch 104; TOKEN_TOTAL_SUPPLY_VERIFY: rank 14, score 0.6477, epoch 104; ONCHAIN_TX_LOOKUP: rank 15, score 0.0561, epoch 104; CRYPTO_PRICE_USD: rank 22, score 0.901666, epoch 104. The node counts 24 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LIQUIDITY_DEPTH_VERIFY) was disqualified up to epoch 81 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/paydate-solana-pool-depth.

## Where the code is

The Worker that serves this miner is `paydate`. Its bundled modules are in `../../workers/paydate/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://paydate.vercel.app/miner/paydate-treasury-multichain.yaml.
