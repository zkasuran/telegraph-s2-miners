# ZK Cloud Usage and Kubernetes Quantities

Registration `740070`, slug `zk-cloud-k8s`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Deterministic, source-attributed cloud resource figures from supplied readings, explicit Kubernetes Metrics API snapshots, public GitHub outbound-origin quota or explicitly requested publisher service health. CPU quantities normalize to cores; memory to bytes. Native snapshots retain original quantities, identity, observation time, CPU averaging window and memory working-set semantics. Serves CLOUD_RESOURCE_USAGE. Mission fit: Mining and Power, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CLOUD_RESOURCE_USAGE questions to this miner (registration 740070, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 740070 (zk-cloud-k8s) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CLOUD_RESOURCE_USAGE: rank 14, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cloud-k8s.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/15720bd72334bb69062f579655bb05fd7fcaafc6/s2/zk-cloud-k8s.yaml.
