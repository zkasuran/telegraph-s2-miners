# NetWire SSL Verification

Registration `5384`, slug `netwire-ssl`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Validity of a domain's TLS certificate, read live at request time. A Cloudflare Worker cannot read the raw peer certificate off the socket, so this combines two keyless read-only signals. A live HTTPS request confirms the handshake completes against a currently valid chain. The public crt.sh certificate transparency logs give the most recent certificate's issuer and validity window. Serves SSL_VERIFICATION_CERT. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/ssl-check?domain=example.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, certificate_valid, confidence, domain. 3. Through Telegraph the node routes SSL_VERIFICATION_CERT questions to this miner (registration 5384, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: domain is a hostname such as example.com or github.com. A full URL or a whole question is accepted too, the host is read from it.

## Evidence

Registration 5384 (netwire-ssl) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SSL_VERIFICATION_CERT: rank 11, score 0.75, epoch 106. The node counts 82 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, certificate_valid, confidence, domain. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/netwire-ssl.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmUNbKR2zN116YoGgbZxwB7yCHF38fcvMR37ZbLvKXygxM.
