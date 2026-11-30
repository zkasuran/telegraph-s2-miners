# ScholarWire Verified Academic Search

Registration `78251`, slug `zk-scholar`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Academic search from live Crossref and DataCite bibliographic metadata, with OpenAlex as an available fallback and independent DOI/title/year index checks. Accepts a subject, full paper-search request, quoted title or DOI. Preserves requested counts, year windows and ordering. Reports disagreements explicitly; citations and result totals are scoped to their source and retrieved candidates. Serves ACADEMIC_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/papers?query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, bibliography_format, brief, confidence. 3. Through Telegraph the node routes ACADEMIC_SEARCH questions to this miner (registration 78251, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 78251 (zk-scholar) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ACADEMIC_SEARCH: rank 7, score 0.1437, epoch 87. The node counts 21 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, bibliography_format, brief, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-scholar.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a1e3938b10894e84af365d16b9374757c4ed94be/s2/zk-scholar.yaml.
