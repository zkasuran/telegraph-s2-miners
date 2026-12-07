# NetWire SSL Verification (alias)

Registration `6278`, slug `0-netwire-ssl`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Validity of a domain's TLS certificate, read live at request time. A Cloudflare Worker cannot read the raw peer certificate off the socket, so this combines two keyless read-only signals. A live HTTPS request confirms the handshake completes against a currently valid chain. The public crt.sh certificate transparency logs give the most recent certificate's issuer and validity window. Serves SSL_VERIFICATION_CERT. Mission fit: Model Economy (closest fit, the intent is not in a mission list). Tie-break alias of netwire-ssl: the same route and the same answers. The slug starts with 0- so that it sorts before its source when scores tie. Details in aliases/README.md. Known issue: The node lists SSL_VERIFICATION_CERT as suspicious on 2026-12-07.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/ssl-check?domain=example.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, certificate_valid, confidence, domain. 3. Through Telegraph the node routes SSL_VERIFICATION_CERT questions to this miner (registration 6278, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: domain is a hostname such as example.com or github.com. A full URL or a whole question is accepted too, the host is read from it. The node lists SSL_VERIFICATION_CERT as suspicious on 2026-12-07.

## Evidence

Registration 6278 (0-netwire-ssl) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SSL_VERIFICATION_CERT: rank 1, score 1, epoch 137. The node counts 132 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, certificate_valid, confidence, domain. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-netwire-ssl.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f53e5fd6924eae533bf673620fc4f53d1c912c37/aliases/0-netwire-ssl.yaml.
