# Ethereum beacon-chain validator state

Registration `6330`, slug `0-zk-beacon-validator`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

State of one Ethereum beacon-chain validator by index, read from public beacon APIs: status, slashed flag, effective balance, balance, activation epoch and exit epoch. Serves VALIDATOR_PERFORMANCE_VERIFY. Mission fit: Asset Management, Mining and Power (listed intent). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/validator?prompt=Write+one+short+sentence+about+rain.&query=climate+change&validator_index=1" 2. Expect HTTP 200 and JSON with fields activation_epoch, active, answer, as_of, balance_gwei, confidence. 3. Through Telegraph the node routes VALIDATOR_PERFORMANCE_VERIFY questions to this miner (registration 6330, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6330 (0-zk-beacon-validator) is active on the Telegraph devnode since 2026-12-05, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VALIDATOR_PERFORMANCE_VERIFY: rank 1, score 1, epoch 199. The node counts 5 requests served by this miner. Checked on 2026-12-16: the access link returns HTTP 200 with JSON fields activation_epoch, active, answer, as_of, balance_gwei, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-beacon-validator.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f7c3770f9df7b15838776a3633519e9513eb8b40/answers/descriptors/0-zk-beacon-validator.yaml.
