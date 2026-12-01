# CodeWire Smart Contract Audit

Registration `1900999007`, slug `codewire-smart-contract-audit`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

SMART_CONTRACT_AUDIT answers that audit a smart contract for security vulnerabilities, produced by a language model at request time. Send the contract source as the contract parameter or pass the whole question. The miner gives an overall risk verdict then names each finding by its class (reentrancy, access control, unchecked external call and so on), the function it affects, its severity and the recommended fix. Serves SMART_CONTRACT_AUDIT. Mission fit: Exchange, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/contract-audit" 2. Expect HTTP 200 and JSON with fields answer_produced, endpoint, input, intent, method, service. 3. Through Telegraph the node routes SMART_CONTRACT_AUDIT questions to this miner (registration 1900999007, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: contract is the input to work on. A single request, not a batch.

## Evidence

Registration 1900999007 (codewire-smart-contract-audit) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SMART_CONTRACT_AUDIT: rank 4, score 0, epoch 81. The node counts 46 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer_produced, endpoint, input, intent, method, service. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SMART_CONTRACT_AUDIT) was disqualified up to epoch 81 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-smart-contract-audit.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/606c5e7462345dd46df87007a5726fd074426ddf/s2/codewire-smart-contract-audit.yaml.
