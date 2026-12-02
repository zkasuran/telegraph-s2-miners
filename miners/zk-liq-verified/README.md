# VerifyWire Exact Pool Liquidity

Registration `5059`, slug `zk-liq-verified`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Total USD reserve value of the exact requested DEX pool and chain, read from GeckoTerminal and independently compared with DEX Screener. Checks pool and token identities, reports observation times and source differences and refuses conflicting inputs. Total reserves are distinct from executable trade depth. Serves LIQUIDITY_DEPTH_VERIFY. Mission fit: Asset Management, Exchange, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/depth?pool=USDC%2FWETH+0.05%25&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, attribution, cache_age_seconds, cache_status, chain, confidence. 3. Through Telegraph the node routes LIQUIDITY_DEPTH_VERIFY questions to this miner (registration 5059, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Budget at most 20 verification calls per minute; upstream cooldowns are honored.

## Evidence

Registration 5059 (zk-liq-verified) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LIQUIDITY_DEPTH_VERIFY: rank 12, score 0.0865, epoch 103. The node counts 32 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, cache_age_seconds, cache_status, chain, confidence. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LIQUIDITY_DEPTH_VERIFY) was disqualified up to epoch 68 after the miner refused a question with verification_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-liq-verified.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6602f2c64915422befb6b2f5831c10ce18426bb2/s2/zk-liq-verified.yaml.
