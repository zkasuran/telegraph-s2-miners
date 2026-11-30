# TextWire Grammar and Spell Check

Registration `1900999016`, slug `textwire-grammar-spell-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Grammar and spelling check for a text, produced by a language model at request time. Send the text and the miner returns the fully corrected version followed by one line per fix naming the original wording and its correction. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the GRAMMAR_SPELL_CHECK intent. Serves GRAMMAR_SPELL_CHECK. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/grammar" 2. Expect HTTP 200 and JSON with fields as_of, confidence, intent, summary. 3. Through Telegraph the node routes GRAMMAR_SPELL_CHECK questions to this miner (registration 1900999016, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999016 (textwire-grammar-spell-check) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GRAMMAR_SPELL_CHECK: rank 12, score 0.0513, epoch 76. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, intent, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-grammar-spell-check.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/24e97af19d6529a13a1f463e2d2259a2c31f0eed/s2/textwire-grammar-spell-check.yaml.
