# AssistWire Chatbot Conversation

Registration `4422`, slug `assistwire-chatbot-conversation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

CHATBOT_CONVERSATION answers for conversational queries, produced by a language model at request time. Send the user message or the whole question and the miner returns a direct reply that holds the conversational context, matches the tone and gives a clear useful response to what was actually asked. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves CHATBOT_CONVERSATION. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CHATBOT_CONVERSATION questions to this miner (registration 4422, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: message is the user message or the whole question. A single turn, not a batch.

## Evidence

Registration 4422 (assistwire-chatbot-conversation) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CHATBOT_CONVERSATION: rank 10, score 0.0179, epoch 105. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/assistwire-chatbot-conversation.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/assistwire-chatbot-conversation.yaml.
