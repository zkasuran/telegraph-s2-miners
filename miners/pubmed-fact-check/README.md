# Fact check against the medical literature

Registration `6368`, slug `pubmed-fact-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks health and science claims against PubMed systematic reviews, meta-analyses and trials, then gives a verdict from True to False with the reasoning and the PubMed records it relies on. Serves FACT_CHECK. Mission fit: Asset Management, Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/factcheck-pubmed?claim=What+is+the+capital+of+France%3F&prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FACT_CHECK questions to this miner (registration 6368, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6368 (pubmed-fact-check) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FACT_CHECK: rank 2, score 0.8582, epoch 214. The node counts 1 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/pubmed-fact-check.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/pubmed-fact-check.yaml.
