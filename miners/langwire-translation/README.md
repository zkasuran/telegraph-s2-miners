# LangWire Translation

Registration `7337`, slug `langwire-translation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Translate a phrase or a sentence into a target language, read live at request time from the public keyless MyMemory API. Answers the LANGUAGE_TRANSLATION intent for the common world languages by name or by ISO code. The source language is auto-detected when it is not given. The translated text is the answer, stated verbatim in the sentence and repeated in the readings with the languages and the match quality. No API key. Serves LANGUAGE_TRANSLATION. Mission fit: Consumer Platform, Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-lang.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LANGUAGE_TRANSLATION questions to this miner (registration 7337, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the phrase or sentence to translate. target is a language name (Spanish) or an ISO code (es). A whole question such as Translate "good morning" into Spanish is accepted too.

## Evidence

Registration 7337 (langwire-translation) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LANGUAGE_TRANSLATION: rank 2, score 0.0973, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/langwire-translation.

## Where the code is

The Worker that serves this miner is `telegraph-lang`. Its bundled modules are in `../../workers/telegraph-lang/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/Qmbycq1ufnyTrDsA135Wx85x2Yt726qjA6xu5iKJV66fVL.
