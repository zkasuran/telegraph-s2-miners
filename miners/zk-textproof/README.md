# TextProof Published-Text Provenance

Registration `731285`, slug `zk-textproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless Wikisource quotation verification with independently checked Standard Ebooks document snapshots. Checks the entire normalized passage against document paragraphs, identifies the source revision and preserves uncertainty about the submitted copy's authorship, AI use, originality, factual truth and surrounding attribution. Serves TEXT_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-textproof.margyn.workers.dev/authenticity?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields additional_checks, additional_source_status, as_of, authorship, checked_at, checked_candidates. 3. Through Telegraph the node routes TEXT_AUTHENTICITY_CHECK questions to this miner (registration 731285, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One passage or authenticity question per call, at most 8000 Unicode characters.

## Evidence

Registration 731285 (zk-textproof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_AUTHENTICITY_CHECK: rank 10, score 0.1569, epoch 87. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields additional_checks, additional_source_status, as_of, authorship, checked_at, checked_candidates. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-textproof.

## Where the code is

The Worker that serves this miner is `telegraph-s2-textproof`. Its bundled modules are in `../../workers/telegraph-s2-textproof/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8bc4ef6efbf033fb97d472cc87f55e3e9fa77c35/s2/zk-textproof.yaml.
