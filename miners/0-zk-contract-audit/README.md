# Smart contract security review with fetched source

Registration `6338`, slug `0-zk-contract-audit`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Security review of Solidity code. It fetches the pinned GitHub source or the verified source of a contract address first and then reviews it with a language model. Names the vulnerability class with its SWC id and the exact function. It quotes only code that exists in the fetched source. Serves SMART_CONTRACT_AUDIT. Mission fit: Exchange, Web3 Native and DeFi (listed intent). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/audit?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, confidence, found, model. 3. Through Telegraph the node routes SMART_CONTRACT_AUDIT questions to this miner (registration 6338, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6338 (0-zk-contract-audit) is active on the Telegraph devnode since 2026-12-05, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SMART_CONTRACT_AUDIT: rank 12, score 0.0436, epoch 213. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, confidence, found, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-contract-audit.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f7c3770f9df7b15838776a3633519e9513eb8b40/answers/descriptors/0-zk-contract-audit.yaml.
