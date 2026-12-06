# Fraud risk scoring

Registration `4416`, slug `riskwire-fraud-risk`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Scores wallets, domains, IPs, emails, cards and described scenarios from 0 to 1. It checks the OFAC SDN address lists, the ScamSniffer scam lists, OpenPhish, threat feeds, domain registration age, disposable email lists, card checksums and on-chain state. Serves FRAUD_RISK. Mission fit: Consumer Platform, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/fraud-risk?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&description=What+is+the+capital+of+France%3F&query=climate+change&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree.&transaction=What+is+the+capital+of+France%3F" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FRAUD_RISK questions to this miner (registration 4416, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4416 (riskwire-fraud-risk) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FRAUD_RISK: rank 3, score 0.9706, epoch 130. The node counts 14 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/riskwire-fraud-risk.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/riskwire-fraud-risk.yaml.
