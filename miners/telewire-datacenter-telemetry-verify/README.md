# Data centre telemetry from the WEDISTRICT dataset

Registration `4457`, slug `telewire-datacenter-telemetry-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reads hourly server telemetry from the Zenodo record 14163174 workbooks of the Luleå WEDISTRICT demonstration data centre (power, CPU power and CPU temperatures per server sheet) and grades supplied PUE, temperature and humidity readings against Uptime Institute and ASHRAE benchmarks. Serves DATACENTER_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/datacenter-telemetry-verify?data=What+is+the+capital+of+France%3F&query=climate+change&readings=What+is+the+capital+of+France%3F&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes DATACENTER_TELEMETRY_VERIFY questions to this miner (registration 4457, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4457 (telewire-datacenter-telemetry-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DATACENTER_TELEMETRY_VERIFY: rank 1, score 0.9869, epoch 142. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/telewire-datacenter-telemetry-verify.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/telewire-datacenter-telemetry-verify.yaml.
