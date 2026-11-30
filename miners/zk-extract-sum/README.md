# Source-Extractive Summarization

Registration `710921`, slug `zk-extract-sum`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Deterministic extractive summary of supplied source prose. Selects whole sentences verbatim with source offsets, preserving numbers, names and wording. No model generation or external lookup. Default is up to four sentences within 160 words; sentence counts, bullet points and word limits in question are supported when whole source sentences can satisfy them. constraints_met reports unmet requests. Serves TEXT_SUMMARIZATION. Mission fit: Conflict Intelligence, Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TEXT_SUMMARIZATION questions to this miner (registration 710921, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Supplied text must be no longer than 8000 JavaScript UTF-16 code units.

## Evidence

Registration 710921 (zk-extract-sum) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_SUMMARIZATION: rank 8, score 0.0149, epoch 87. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-extract-sum.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/39b48272446185e6b8025a8af31269bd7afddd73/s2/zk-extract-sum.yaml.
