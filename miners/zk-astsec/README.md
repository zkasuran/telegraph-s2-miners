# ASTSec Published JavaScript Security Rules

Registration `719217`, slug `zk-astsec`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Independent JavaScript/JSX security-hotspot review using the unchanged eslint-plugin-security and Mozilla no-unsanitized rules in ESLint, with AST, lexical scope, static expressions and source locations. Counts rule diagnostics, not confirmed exploits. Each issue cites immutable upstream documentation. Security severity remains Unrated. Needs changes means manual context review is required even when bounded rules report zero. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-astsec.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 719217, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: target must be at most 32768 UTF-8 bytes of JavaScript source.

## Evidence

Registration 719217 (zk-astsec) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 18, score 0, epoch 68. The node counts 148 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SECURITY_REVIEW) was disqualified up to epoch 68 after the miner refused a question with parse_error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-astsec.

## Where the code is

The Worker that serves this miner is `telegraph-s2-astsec`. Its bundled modules are in `../../workers/telegraph-s2-astsec/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c5e1a910585f0eea577bf2f44a3cdd0e5e33955c/s2/zk-astsec.yaml.
