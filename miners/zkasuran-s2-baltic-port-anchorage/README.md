# Baltic Port Anchorage Watch

Registration `202611205`, slug `zkasuran-s2-baltic-port-anchorage`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live congestion for 25 Finnish and Estonian ports, listed at /port-congestion/ports: vessels whose AIS status is at anchor within a fixed radius of the port, their mean anchorage wait from this miner's own 10-minute observations, vessels at berth and a congestion level. AIS positions from Fintraffic Digitraffic (CC BY 4.0). Other ports return port_not_covered. Serves LIVE_PORT_CONGESTION. Mission fit: Commodities, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vessel.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LIVE_PORT_CONGESTION questions to this miner (registration 202611205, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The request value is at most 256 UTF-8 bytes.

## Evidence

Registration 202611205 (zkasuran-s2-baltic-port-anchorage) is active on the Telegraph devnode since 2026-11-24, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LIVE_PORT_CONGESTION: rank 4, score 0.1477, epoch 68. The node counts 5 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-baltic-port-anchorage.

## Where the code is

The Worker that serves this miner is `telegraph-vessel`. Its bundled modules are in `../../workers/telegraph-vessel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bf7ecf8960788345531110df77dfb5d82f6c6923/s2/logistics/port-congestion.yaml.
