# Vessel identity and AIS position

Registration `4463`, slug `vesselwire-vessel-telemetry-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Identifies vessels by IMO number or MMSI from Wikidata and reads live AIS position, speed and course from Fintraffic Digitraffic for vessels in its coverage. It states plainly when no open AIS report exists. Serves VESSEL_TELEMETRY_VERIFY. Mission fit: Commodities, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/vessel-telemetry-verify?mmsi=366999710&vessel=What+is+the+capital+of+France%3F" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes VESSEL_TELEMETRY_VERIFY questions to this miner (registration 4463, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4463 (vesselwire-vessel-telemetry-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VESSEL_TELEMETRY_VERIFY: rank 10, score 0.0016, epoch 132. The node counts 77 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 11 calls to it and 10 succeeded. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/vesselwire-vessel-telemetry-verify.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/vesselwire-vessel-telemetry-verify.yaml.
