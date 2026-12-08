# VisionWire KYC Biometric Liveness

Registration `4440`, slug `visionwire-kyc-liveness`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Judge whether a selfie or liveness capture is a live human matching an identity document, rather than a mask, print or screen replay. Send the selfie as ?selfie_url= and the document as ?document_url=. Both URLs may instead be in the question. The miner returns a liveness and face-match verdict with the signs it can see. Serves KYC_BIOMETRIC_LIVENESS. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes KYC_BIOMETRIC_LIVENESS questions to this miner (registration 4440, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: selfie_url is a public URL to the selfie or liveness capture. document_url is the identity document. Both URLs may instead be carried in the question.

## Evidence

Registration 4440 (visionwire-kyc-liveness) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: KYC_BIOMETRIC_LIVENESS: rank 10, score 0.0015, epoch 142. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/visionwire-kyc-liveness.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/visionwire-kyc-liveness.yaml.
