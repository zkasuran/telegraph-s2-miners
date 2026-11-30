# AssistWire General LLM Evaluation

Registration `76441`, slug `zk-llm-general`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Qualitative evaluation of an actual model output against its supplied task. Uses the existing AssistWire Worker and commercial MiniMax integration. Returns prose observations, not verified ground truth. Canonical rating, score, strengths and errors fields are not yet available. Serves LLM_OUTPUT_EVALUATION. Mission fit: Consumer Platform, Model Economy, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/evaluate-output?task=Summarize+the+report+in+one+sentence.&output=The+capital+of+France+is+Paris." 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes LLM_OUTPUT_EVALUATION questions to this miner (registration 76441, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 76441 (zk-llm-general) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LLM_OUTPUT_EVALUATION: rank 8, score 0.0651, epoch 87. The node counts 48 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 9 calls to it and 9 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-llm-general.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5b96d96ad2af108afd9c9bda21108037be5d4e30/s2/zk-llm-general.yaml.
