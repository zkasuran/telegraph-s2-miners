# Airline fare rules

Registration `4460`, slug `tripwire-fare-rule-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Change, cancellation and refund rules of an airline fare by carrier, fare brand, fare basis or booking class, including US DOT and EU refund rules. Serves FARE_RULE_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/fare-rule-verify?query=climate+change&rules=What+is+the+capital+of+France%3F&scenario=What+is+the+capital+of+France%3F&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FARE_RULE_VERIFY questions to this miner (registration 4460, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4460 (tripwire-fare-rule-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FARE_RULE_VERIFY: rank 5, score 0.0015, epoch 137. The node counts 6 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tripwire-fare-rule-verify.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/tripwire-fare-rule-verify.yaml.
