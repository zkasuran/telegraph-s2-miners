# TripWire Return Policy Verify

Registration `4461`, slug `tripwire-return-policy-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Return-policy check, answered by a language model at request time. Send the store or product return and refund policy and a scenario and the miner returns a clear verdict (eligible, not eligible, eligible with conditions or insufficient information) naming the clause that decides it such as the return window, the item condition, a restocking fee or a final-sale category. Serves RETURN_POLICY_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes RETURN_POLICY_VERIFY questions to this miner (registration 4461, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the return policy and the scenario. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4461 (tripwire-return-policy-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RETURN_POLICY_VERIFY: rank 10, score 0.0029, epoch 129. The node counts 13 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 4 calls to it and 4 succeeded. Checked on 2026-12-06: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tripwire-return-policy-verify.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tripwire-return-policy-verify.yaml.
