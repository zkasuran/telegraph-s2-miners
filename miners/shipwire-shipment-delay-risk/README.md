# Shipment delay risk

Registration `4453`, slug `shipwire-shipment-delay-risk`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Grades the delay risk of a shipment from its route, mode and date: chokepoints and diversions, seasonal peaks, weather seasons, port congestion, customs and carrier reliability. Serves SHIPMENT_DELAY_RISK. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/shipment-delay-risk?query=climate+change&scenario=What+is+the+capital+of+France%3F&shipment=Parcel+2+kg+from+Taipei+to+Kaohsiung&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SHIPMENT_DELAY_RISK questions to this miner (registration 4453, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4453 (shipwire-shipment-delay-risk) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIPMENT_DELAY_RISK: rank 4, score 0.9967, epoch 137. The node counts 1 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/shipwire-shipment-delay-risk.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/shipwire-shipment-delay-risk.yaml.
