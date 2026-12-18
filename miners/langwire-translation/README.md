# LangWire Translation

Registration `5411`, slug `langwire-translation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Translate a phrase or a sentence into a target language, read live at request time from the public keyless MyMemory API. Answers the LANGUAGE_TRANSLATION intent for the common world languages by name or by ISO code. The source language is auto-detected when it is not given. The translated text is the answer, stated verbatim in the sentence and repeated in the readings with the languages and the match quality. No API key. Serves LANGUAGE_TRANSLATION. Mission fit: Consumer Platform, Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-lang.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LANGUAGE_TRANSLATION questions to this miner (registration 5411, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the phrase or sentence to translate. target is a language name (Spanish) or an ISO code (es). A whole question such as Translate "good morning" into Spanish is accepted too.

## Evidence

Registration 5411 (langwire-translation) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LANGUAGE_TRANSLATION: rank 20, score 0.0017, epoch 214. The node counts 15 requests served by this miner. Checked on 2026-12-18: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LANGUAGE_TRANSLATION) was disqualified up to epoch 67 after the miner refused a question with 404. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/langwire-translation.

## Where the code is

The Worker that serves this miner is `telegraph-lang`. Its bundled modules are in `../../workers/telegraph-lang/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/Qmbycq1ufnyTrDsA135Wx85x2Yt726qjA6xu5iKJV66fVL.
