# AssistWire Telegraph Knowledge

Registration `4426`, slug `assistwire-telegraph-knowledge`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

TELEGRAPH_KNOWLEDGE answers for questions about the Telegraph protocol, its miners, validators, intents and ecosystem, produced by a language model at request time. The model is grounded in a verified brief of how the protocol works, so it answers from facts rather than guessing and says plainly when a specific detail is outside that brief. Serves TELEGRAPH_KNOWLEDGE. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/telegraph-knowledge?query=climate+change&topic=technology" 2. Expect HTTP 200 and JSON with fields answer, answer_kind, as_of, attribution, brief, headline. 3. Through Telegraph the node routes TELEGRAPH_KNOWLEDGE questions to this miner (registration 4426, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the Telegraph question. A single question, not a batch.

## Evidence

Registration 4426 (assistwire-telegraph-knowledge) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TELEGRAPH_KNOWLEDGE: rank 10, score 0.0013, epoch 141. The node counts 43 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 9 calls to it and 9 succeeded. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields answer, answer_kind, as_of, attribution, brief, headline. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/assistwire-telegraph-knowledge.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/assistwire-telegraph-knowledge.yaml.
