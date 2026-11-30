# ZK Source-Verified Keyphrases

Registration `790171017`, slug `zk-keyphrase`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-aware keyword extraction. For a complete CC BY scientific title and abstract (or a complete abstract) that exactly matches Europe PMC public XML, returns the original author keyword strings and their original order, with the source, licence and literal Unicode spans. Labels absent from the passage are explicitly distinguished. Otherwise ranks literal noun phrases extracted from the supplied text. Serves KEYWORD_EXTRACTION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes KEYWORD_EXTRACTION questions to this miner (registration 790171017, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One passage of at most 8000 Unicode code points.

## Evidence

Registration 790171017 (zk-keyphrase) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: KEYWORD_EXTRACTION: rank 8, score 0.1128, epoch 87. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-keyphrase.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/02037f051fcd9a1b884cb61488a1759719745fb8/s2/zk-keyphrase.yaml.
