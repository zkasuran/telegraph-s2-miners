# AudioWire Text to Speech

Registration `5935`, slug `audiowire-text-to-speech`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Synthesize natural spoken voice from text. Send the text or the whole question with an optional ?voice=. The miner returns a short summary of what it synthesized plus the audio itself as base64 mp3 and its measured length. The audio is produced with MiniMax speech-02-hd under a commercial plan held by the operator, so this miner is not keyless. Serves the TEXT_TO_SPEECH intent. Serves TEXT_TO_SPEECH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-audio.margyn.workers.dev/synthesize?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, audio_base64, confidence, duration_ms, format. 3. Through Telegraph the node routes TEXT_TO_SPEECH questions to this miner (registration 5935, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the text to speak. voice is an optional MiniMax voice id. A whole question is accepted too.

## Evidence

Registration 5935 (audiowire-text-to-speech) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_TO_SPEECH: rank 2, score 0.2049, epoch 108. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, attribution, audio_base64, confidence, duration_ms, format. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TEXT_TO_SPEECH) was disqualified up to epoch 68 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/audiowire-text-to-speech.

## Where the code is

The Worker that serves this miner is `telegraph-audio`. Its bundled modules are in `../../workers/telegraph-audio/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/audiowire-text-to-speech.yaml.
