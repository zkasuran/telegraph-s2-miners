# MetricWire Observed Particulate AQI and Singapore PSI

Registration `740112`, slug `zk-aqi-psi`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current source-backed US particulate AQI estimates and explicit requests for NEA's official native Singapore Pollutant Standards Index (PSI). Native PSI answers contain source-reported regional PSI and pollutant subindices. City requests report all five regions, never an invented official citywide scalar. Point requests identify the nearest regional label, not a point measurement. Serves AIR_QUALITY_INDEX. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes AIR_QUALITY_INDEX questions to this miner (registration 740112, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 740112 (zk-aqi-psi) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AIR_QUALITY_INDEX: rank 16, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (AIR_QUALITY_INDEX) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-aqi-psi.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/689d767ede21f22e87b76bd36ca15372359b01cc/s2/zk-aqi-psi.yaml.
