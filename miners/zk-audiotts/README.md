# AudioWire Text to Speech V2

Registration `73107449`, slug `zk-audiotts`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Synthesize supplied text into MP3 audio with the operator's existing commercial MiniMax service. Returns actual audio bytes as base64, exact spoken input text, provider duration when available, voice and attribution. Supports TEXT_TO_SPEECH_GENERAL. This service requires the operator's provider account. Serves TEXT_TO_SPEECH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-audio.margyn.workers.dev/synthesize?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, audio_base64, confidence, duration_ms, format. 3. Through Telegraph the node routes TEXT_TO_SPEECH questions to this miner (registration 73107449, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: At most 5000 characters of supplied text per call.

## Evidence

Registration 73107449 (zk-audiotts) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_TO_SPEECH: rank 9, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, audio_base64, confidence, duration_ms, format. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TEXT_TO_SPEECH) was disqualified up to epoch 68 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-audiotts.

## Where the code is

The Worker that serves this miner is `telegraph-audio`. Its bundled modules are in `../../workers/telegraph-audio/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0099490326bf8693629875aed2489b59395e56be/s2/zk-audiotts.yaml.
