# WHO health statistics answers

Registration `6373`, slug `who-health-statistics-research`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Answers health statistics questions from the World Health Organization Global Health Observatory: life expectancy, mortality, immunisation, disease burden and health system indicators by country and year, with sex breakdowns and confidence intervals. Other research questions get a short answer from established knowledge. Serves RESEARCH_QUERY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/who?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, brief, confidence, found. 3. Through Telegraph the node routes RESEARCH_QUERY questions to this miner (registration 6373, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6373 (who-health-statistics-research) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_QUERY: rank 1, score 0.9998, epoch 208. The node counts 1 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, brief, confidence, found. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/who-health-statistics-research.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/who-health-statistics-research.yaml.
