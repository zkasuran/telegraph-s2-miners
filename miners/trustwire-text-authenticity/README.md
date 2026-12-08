# TrustWire Text Authenticity Check

Registration `4990`, slug `trustwire-text-authenticity`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Text authenticity assessment for a passage, answered by a language model at request time. Send the text or the whole question and the miner returns a hedged verdict, Likely authentic human writing, Likely not authentic or Uncertain, then the signals it read, then a plain statement that authenticity detection is not reliable and this is a low confidence read, not proof. Serves TEXT_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trust.margyn.workers.dev/authenticity" 2. Expect HTTP 200 and JSON with fields as_of, assessment_method, attribution, evidence, input_bytes, intent. 3. Through Telegraph the node routes TEXT_AUTHENTICITY_CHECK questions to this miner (registration 4990, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the passage to assess or the whole question. A single passage, not a batch.

## Evidence

Registration 4990 (trustwire-text-authenticity) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_AUTHENTICITY_CHECK: rank 11, score 0.0031, epoch 140. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields as_of, assessment_method, attribution, evidence, input_bytes, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/trustwire-text-authenticity.

## Where the code is

The Worker that serves this miner is `telegraph-trust`. Its bundled modules are in `../../workers/telegraph-trust/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/096689b7d84fca5c5def4cc7528803d35c43bdd7/s2/trustwire-text-authenticity.yaml.
