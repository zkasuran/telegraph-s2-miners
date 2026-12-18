# GuardWire Port Scan Audit

Registration `4447`, slug `guardwire-port-scan-audit`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Which common service ports accept a TCP connection on the host the caller names, read live at request time. It opens a connection to a fixed short list of common service ports (FTP, SSH, DNS, HTTP, POP3, IMAP, HTTPS, SMB, MySQL, RDP, PostgreSQL, Redis and the HTTP and HTTPS alternates), waits briefly for each to be accepted, then closes it. Serves PORT_SCAN_AUDIT. Mission fit: Commodities (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/port-audit?host=example.com" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_count, closed_ports, confidence, host. 3. Through Telegraph the node routes PORT_SCAN_AUDIT questions to this miner (registration 4447, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: host is a hostname or IP such as example.com. A full URL or a whole question is accepted too, the host is read from it.

## Evidence

Registration 4447 (guardwire-port-scan-audit) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PORT_SCAN_AUDIT: rank 3, score 0.0053, epoch 214. The node counts 4 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_count, closed_ports, confidence, host. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-port-scan-audit.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-port-scan-audit.yaml.
