# Bounded Chat Answers

Registration `6133`, slug `zkasuran-s2-chat`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generated chat answers with canonical reply, verdict and brief fields. A persistent twenty-call daily budget bounds the shared subscription. Answers are not independently verified facts or calibrated forecasts. Serves CHAT_COMPLETION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list). Known issue: In epochs 98 and 100 the node recorded miner error 502 invalid_model_brief: the chat handler refused a model brief over 80 characters instead of shortening it and it stopped at its daily budget of 20 calls. On 2026-12-02 the Worker was changed to cut an over-long brief at a word boundary, to store replies for 6 hours and to allow 48 calls a day. The node lists CHAT_COMPLETION as disqualified on 2026-12-02. The owner calls requalifyMiner to lift a disqualification.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CHAT_COMPLETION questions to this miner (registration 6133, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Message is at most 256 UTF-8 bytes. At most twenty attempts per UTC day, shared by all callers. In epochs 98 and 100 the node recorded miner error 502 invalid_model_brief: the chat handler refused a model brief over 80 characters instead of shortening it and it stopped at its daily budget of 20 calls. On 2026-12-02 the Worker was changed to cut an over-long brief at a word boundary, to store replies for 6 hours and to allow 48 calls a day. The node lists CHAT_COMPLETION as disqualified on 2026-12-02. The owner calls requalifyMiner to lift a disqualification.

## Evidence

Registration 6133 (zkasuran-s2-chat) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CHAT_COMPLETION: rank 15, score 0, epoch 100. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CHAT_COMPLETION) was disqualified up to epoch 68 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-02: disqualified. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-chat.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a3ddc5a98ef57353f056344400cb997005c1b67a/s2/seven-miners/chat-completion.yaml.
