# ChainWire Token Holder Count

Registration `5375`, slug `chainwire-holder-count`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Distinct holder-address count for an ERC-20 token on a named EVM chain, read live from the public Blockscout API at request time. Answers the TOKEN_HOLDER_COUNT intent for Ethereum, Base, Arbitrum and Polygon. Give it a contract address or a known symbol; the figure is Blockscout's own holders_count, no API key and nothing cached that can silently go stale. Serves TOKEN_HOLDER_COUNT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/holders?chain=ethereum&token=USDC" 2. Expect HTTP 200 and JSON with fields as_of, attribution, chain, chain_id, confidence, contract_address. 3. Through Telegraph the node routes TOKEN_HOLDER_COUNT questions to this miner (registration 5375, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: chain must be one of ethereum, base, arbitrum, polygon (the chains with a public Blockscout instance). Token is a 0x contract address or a known symbol.

## Evidence

Registration 5375 (chainwire-holder-count) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TOKEN_HOLDER_COUNT: rank 12, score 0.1129, epoch 103. The node counts 350 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, chain, chain_id, confidence, contract_address. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/chainwire-holder-count.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmSVAgbPQViu3cLA5rSS3iLM9za54xnpb2tAVmgUeGEPJr.
