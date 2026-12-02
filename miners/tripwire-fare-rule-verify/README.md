# TripWire Fare Rule Verify

Registration `4460`, slug `tripwire-fare-rule-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Airline fare-rule check, answered by a language model at request time. Send the fare conditions and the action to check such as a change, a cancellation, a refund, a no-show or a baggage allowance and the miner returns a clear verdict (permitted, not permitted, permitted with a fee, conditional or insufficient information) naming the rule that decides it and any fee, deadline or condition. Serves FARE_RULE_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FARE_RULE_VERIFY questions to this miner (registration 4460, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the fare rules and the action to check. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4460 (tripwire-fare-rule-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FARE_RULE_VERIFY: rank 2, score 0.9301, epoch 103. The node counts 6 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tripwire-fare-rule-verify.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tripwire-fare-rule-verify.yaml.
