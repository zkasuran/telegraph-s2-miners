# AssistWire LLM Output Evaluation

Registration `4424`, slug `assistwire-llm-output-evaluation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

LLM_OUTPUT_EVALUATION answers for queries that supply a generative model's output and ask for it to be judged, produced by a language model at request time. Send the model output with the prompt it answered and any cited sources or reference. The miner returns a judgement of factual accuracy, citation support, hallucination, tone and safety, with an overall verdict and the reasons. Serves LLM_OUTPUT_EVALUATION. Mission fit: Consumer Platform, Model Economy, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/evaluate-output?output=The+capital+of+France+is+Paris.&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes LLM_OUTPUT_EVALUATION questions to this miner (registration 4424, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the model output and the question about it. A single output, not a batch.

## Evidence

Registration 4424 (assistwire-llm-output-evaluation) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LLM_OUTPUT_EVALUATION: rank 8, score 0.0275, epoch 117. The node counts 31 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/assistwire-llm-output-evaluation.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/assistwire-llm-output-evaluation.yaml.
