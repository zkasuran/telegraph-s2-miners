# TradeWire Event Outcome Resolution

Registration `7456`, slug `tradewire-event-outcome-resolution`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Resolve the settled outcome of a named public event, read live at request time from English Wikipedia. Send the event, for example a match, an election or a tournament final. The miner finds the best-matching Wikipedia article, reads its summary and returns the outcome, the winner, the final score or the result, with the source article link. Serves EVENT_OUTCOME_RESOLUTION. Mission fit: Asset Management, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes EVENT_OUTCOME_RESOLUTION questions to this miner (registration 7456, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: event is the public event to resolve, named specifically with the year or the participants. A whole question is accepted too.

## Evidence

Registration 7456 (tradewire-event-outcome-resolution) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EVENT_OUTCOME_RESOLUTION: rank 36, score 0, epoch 68. The node counts 22 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-event-outcome-resolution.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tradewire-event-outcome-resolution.yaml.
