# FinWire TVL Lookup

Registration `5410`, slug `finwire-tvl`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Total value locked of a DeFi protocol or a whole chain, read live at request time from DeFiLlama. Answers the TVL_LOOKUP intent in one natural sentence with the figure at full precision. A protocol total comes from the DeFiLlama tvl endpoint, a chain total from its chains list. Give it a protocol slug such as aave or a chain such as ethereum. Defaults to the Aave protocol when unfilled. Serves TVL_LOOKUP. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TVL_LOOKUP questions to this miner (registration 5410, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: protocol is a DeFiLlama slug such as aave, uniswap, lido. Pass chain=ethereum for a chain total instead. A whole question is accepted too. Defaults to aave when unfilled.

## Evidence

Registration 5410 (finwire-tvl) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TVL_LOOKUP: rank 10, score 0.0586, epoch 102. The node counts 16 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/finwire-tvl.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmWme6iT2a2p5ZxXMpDFD97h9oGtPc5gF59bwmpTxcX3Uw.
