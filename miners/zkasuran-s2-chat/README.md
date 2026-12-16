# General assistant replies

Registration `6133`, slug `zkasuran-s2-chat`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Answers general questions and requests directly with concrete steps, examples and numbers. A will-it-happen question opens with Likely, Unlikely or Uncertain. Serves CHAT_COMPLETION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list). Known issue: In epochs 98 and 100 the node recorded miner error 502 invalid_model_brief: the chat handler refused a model brief over 80 characters instead of shortening it and it stopped at its daily budget of 20 calls. On 2026-12-02 the Worker was changed to cut an over-long brief at a word boundary, to store replies for 6 hours and to allow 48 calls a day.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/chat?message=What+is+the+capital+of+France%3F" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CHAT_COMPLETION questions to this miner (registration 6133, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: In epochs 98 and 100 the node recorded miner error 502 invalid_model_brief: the chat handler refused a model brief over 80 characters instead of shortening it and it stopped at its daily budget of 20 calls. On 2026-12-02 the Worker was changed to cut an over-long brief at a word boundary, to store replies for 6 hours and to allow 48 calls a day.

## Evidence

Registration 6133 (zkasuran-s2-chat) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CHAT_COMPLETION: rank 3, score 0.9963, epoch 200. The node counts 3 requests served by this miner. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CHAT_COMPLETION) was disqualified up to epoch 68 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-16: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-chat.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/zkasuran-s2-chat.yaml.
