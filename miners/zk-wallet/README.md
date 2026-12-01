# ChainWire Verified Wallet Balance

Registration `7107303`, slug `zk-wallet`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current native-coin or ERC-20 balance of one address or ENS name on Ethereum, Base, Arbitrum, Optimism, Polygon, Sepolia or Base Sepolia. Reads a pinned block and independently checks the balance and metadata against a second public RPC operator. Reports whole token units, exact base units, block hash, real account nonce/code classification and observation time. Serves WALLET_BALANCE_CHECK. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/balance?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&chain=ethereum" 2. Expect HTTP 200 and JSON with fields account_type, address, as_of, balance, balance_exact, balance_raw. 3. Through Telegraph the node routes WALLET_BALANCE_CHECK questions to this miner (registration 7107303, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7107303 (zk-wallet) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WALLET_BALANCE_CHECK: rank 14, score 0, epoch 76. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields account_type, address, as_of, balance, balance_exact, balance_raw. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WALLET_BALANCE_CHECK) was disqualified up to epoch 76 after the miner refused a question with invalid_params. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: disqualified. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wallet.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6b6397af043f2dfc5f2a381b16c9b867099e6aca/s2/zk-wallet.yaml.
