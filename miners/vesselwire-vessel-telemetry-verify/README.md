# VesselWire Vessel Telemetry Verify

Registration `4463`, slug `vesselwire-vessel-telemetry-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live ship AIS telemetry from Fintraffic's Digitraffic marine service. Give a vessel by MMSI or by name and the miner reads the latest position, speed over ground, course, heading and navigational status and reports them. When the request states a claim about the vessel, a speed, a status such as at anchor or under way or a destination, the miner says whether the live telemetry supports it. Serves VESSEL_TELEMETRY_VERIFY. Mission fit: Commodities, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vessel.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes VESSEL_TELEMETRY_VERIFY questions to this miner (registration 4463, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: pass a nine-digit MMSI as ?mmsi= or name the vessel in the question. A whole question is accepted too.

## Evidence

Registration 4463 (vesselwire-vessel-telemetry-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VESSEL_TELEMETRY_VERIFY: rank 6, score 0.0189, epoch 104. The node counts 73 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 11 calls to it and 10 succeeded. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/vesselwire-vessel-telemetry-verify.

## Where the code is

The Worker that serves this miner is `telegraph-vessel`. Its bundled modules are in `../../workers/telegraph-vessel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/vesselwire-vessel-telemetry-verify.yaml.
