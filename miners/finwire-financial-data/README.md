# FinWire Financial Data

Registration `5408`, slug `finwire-financial-data`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A general financial figure, routed to the right keyless source by what the query names. Answers the FINANCIAL_DATA intent: a named crypto returns a CoinGecko price with market cap and 24 hour change, a protocol or chain returns a DeFiLlama total value locked, a stock returns a Stooq or Yahoo quote. Defaults to a Bitcoin market summary when nothing is named. One natural sentence with a full readings block behind it. Serves FINANCIAL_DATA. Mission fit: Institutional Markets, Mining and Power, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FINANCIAL_DATA questions to this miner (registration 5408, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: query names a crypto, a DeFi protocol, a chain or a stock. Add type=crypto, type=stock or type=tvl to force a route. Defaults to a Bitcoin market summary when unfilled.

## Evidence

Registration 5408 (finwire-financial-data) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FINANCIAL_DATA: rank 17, score 0.0395, epoch 103. The node counts 28 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/finwire-financial-data.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmQa9ntHyPMPvDac8PVTeXh4wRJHNzwuA1zRap5bmuxAL1.
