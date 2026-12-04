# TLS certificate validity from a direct handshake

Registration `6292`, slug `0-sslmix-handshake`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Whether the TLS certificate of a host is valid, read from a real TLS handshake made by a Node.js server. certificate_valid is true only when the chain builds to a trusted root, the certificate is inside its validity window and the host name matches. Self-signed, untrusted, expired, wrong-host and unreachable hosts are false and the verdict says which. Private and reserved addresses are refused before any connection. Serves SSL_VERIFICATION_CERT. Mission fit: Model Economy (closest fit, the intent is not in a mission list). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-mix.vercel.app/api/ssl?host=example.com" 2. Expect HTTP 200 and JSON with fields as_of, authorization_error, certificate_valid, confidence, days_remaining, handshake_ms. 3. Through Telegraph the node routes SSL_VERIFICATION_CERT questions to this miner (registration 6292, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6292 (0-sslmix-handshake) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SSL_VERIFICATION_CERT: rank 2, score 1, epoch 117. The node counts 15 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, authorization_error, certificate_valid, confidence, days_remaining, handshake_ms. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-sslmix-handshake.

## Where the code is

The Worker that serves this miner is `telegraph-mix`. Its bundled modules are in `../../workers/telegraph-mix/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/78ee92e5da5916199500085cb59ae3e0acc99958/mix/descriptors/0-sslmix-handshake.yaml.
