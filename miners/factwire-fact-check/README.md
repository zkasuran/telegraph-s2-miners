# FactWire Fact Check

Registration `4406`, slug `factwire-fact-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fact checking for a claim, answered by a language model at request time. Send the claim or the whole question and the miner returns a one word verdict (True, False, Partly true or Unverifiable) followed by one or two sentences of the correct facts that settle it, covering exactly what the claim asserts. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves FACT_CHECK. Mission fit: Asset Management, Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FACT_CHECK questions to this miner (registration 4406, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: claim is the statement to check or the whole question. A single claim, not a batch.

## Evidence

Registration 4406 (factwire-fact-check) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FACT_CHECK: rank 11, score 0.0498, epoch 141. The node counts 175 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 14 calls to it and 14 succeeded. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-fact-check.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-factwire-miner/main/factwire-fact-check.yaml.
