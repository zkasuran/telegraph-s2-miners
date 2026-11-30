# TrustWire Documented Text Evidence

Registration `731314`, slug `zk-trustrev`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless, bounded text provenance evidence from published statutory passages, documented RFC original/corrected excerpts and OpenPGP clear-signed messages. Returns the canonical Unverifiable verdict for general authenticity with explicit observed evidence and limits. Does not infer human/AI composition, factual truth, originality, signer identity or the submitted copy's edit history. Serves TEXT_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trust.margyn.workers.dev/authenticity?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, assessment_method, attribution, evidence, input_bytes, intent. 3. Through Telegraph the node routes TEXT_AUTHENTICITY_CHECK questions to this miner (registration 731314, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One complete text, at most 8000 characters; preserve surrounding assertions.

## Evidence

Registration 731314 (zk-trustrev) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_AUTHENTICITY_CHECK: rank 3, score 0.211, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, assessment_method, attribution, evidence, input_bytes, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-trustrev.

## Where the code is

The Worker that serves this miner is `telegraph-trust`. Its bundled modules are in `../../workers/telegraph-trust/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a1fa39c8f62f0034b9c18832a20eed49eb94dcb1/s2/zk-trustrev.yaml.
