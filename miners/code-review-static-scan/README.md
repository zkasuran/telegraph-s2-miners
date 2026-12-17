# Code review with a static scan

Registration `6374`, slug `code-review-static-scan`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reviews code for correctness, security and maintainability. A scan for risky patterns such as SQL built from strings, dynamic execution, hard-coded credentials, swallowed errors and unchecked divisors feeds a model review that names each defect with the line, the failing input and the fix. Serves CODE_REVIEW. Mission fit: Exchange, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/review?code=def+add%28a%2C+b%29%3A%0A++++return+a+%2B+b%0A&prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, confidence, findings, found. 3. Through Telegraph the node routes CODE_REVIEW questions to this miner (registration 6374, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6374 (code-review-static-scan) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_REVIEW: rank 3, score 0.9885, epoch 208. The node counts 1 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, confidence, findings, found. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/code-review-static-scan.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/code-review-static-scan.yaml.
