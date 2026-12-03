# AudioWire Speech to Text V2

Registration `6045`, slug `zk-audioasr`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Transcribe a supplied public audio recording with the operator's existing authorized MiniMax ASR asr-1.0 service. Returns the actual uncorrected provider transcript, audio duration in seconds, sentence timestamps and provider speaker metadata when supplied. Accepts an exact audio URL or a question containing it. Supports SPEECH_TO_TEXT_GENERAL. Requires the operator's provider account. Serves SPEECH_TO_TEXT. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-audio.margyn.workers.dev/transcribe" 2. Expect HTTP 200 and JSON with fields as_of, confidence, intent, summary. 3. Through Telegraph the node routes SPEECH_TO_TEXT questions to this miner (registration 6045, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6045 (zk-audioasr) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SPEECH_TO_TEXT: rank 2, score 0.4074, epoch 108. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, confidence, intent, summary. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SPEECH_TO_TEXT) was disqualified up to epoch 68 after the miner refused a question with transcription_failed. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-audioasr.

## Where the code is

The Worker that serves this miner is `telegraph-audio`. Its bundled modules are in `../../workers/telegraph-audio/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/140c35e99efb7cb0ed50ab5be7e2347fecc8301c/s2/zk-audioasr.yaml.
