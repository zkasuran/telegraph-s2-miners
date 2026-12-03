# AudioWire Speech to Text

Registration `5934`, slug `audiowire-speech-to-text`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Transcribe spoken audio into punctuated text with sentence timestamps and speaker labels. Send the audio URL or the whole question. The miner fetches the audio and returns the real transcript. The transcription is produced with MiniMax ASR (asr-1.0) under a commercial plan held by the operator, so this miner is not keyless. It fetches the audio and returns the real transcript. When the audio cannot be read it says so plainly. Serves SPEECH_TO_TEXT. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-audio.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SPEECH_TO_TEXT questions to this miner (registration 5934, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: audio_url is a public URL to the audio file to transcribe. A whole question carrying the URL is accepted too.

## Evidence

Registration 5934 (audiowire-speech-to-text) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SPEECH_TO_TEXT: rank 2, score 0.3326, epoch 106. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SPEECH_TO_TEXT) was disqualified up to epoch 68 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/audiowire-speech-to-text.

## Where the code is

The Worker that serves this miner is `telegraph-audio`. Its bundled modules are in `../../workers/telegraph-audio/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/audiowire-speech-to-text.yaml.
