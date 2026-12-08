# HTTP availability probe

Registration `5270`, slug `zk-uptime-evidence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Probes an HTTP or HTTPS URL twice and reports is_up, the HTTP status, the time to first byte, DNS, TCP and TLS timings, the TLS version, the certificate issuer and expiry and the redirect chain. Serves SERVER_UPTIME_MONITOR. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/uptime?question=What+is+the+capital+of+France%3F" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SERVER_UPTIME_MONITOR questions to this miner (registration 5270, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5270 (zk-uptime-evidence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SERVER_UPTIME_MONITOR: rank 19, score 0.0026, epoch 142. The node counts 5 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-uptime-evidence.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/zk-uptime-evidence.yaml.
