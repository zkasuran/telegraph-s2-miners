#!/usr/bin/env python3
"""Register rejected telegraph-answers slugs again with the same descriptor bytes (a rejected slug may be registered again).

  retry_new.py --commit SHA slug ...      dry run for the named slugs (eth_call, nothing is sent)
  retry_new.py --commit SHA --send slug ... send them one at a time under the wallet lock (ledger-retry.json)
Same bounded registrar as register_mix.py (slot-campaign/register.py: gas ceiling, nonce guard, write-ahead ledger, receipt binding).
The key is read in process from the private env file and never printed."""
import argparse, hashlib, json, sys, time, urllib.request
from pathlib import Path
HERE = Path(__file__).resolve().parent
LANE = HERE.parents[1]                      # .../telegraph-s2
sys.path.insert(0, str(LANE / ".hq" / "slot-campaign"))
import register as chain  # noqa: E402
WALLET_FILE = LANE.parent.parent / ".telegraph-miner-wallet.env"
SIG = "registerMiner(string,bytes32,address,uint256,string[])"
TYPES = ["string", "bytes32", "address", "uint256", "string[]"]
LEDGER = HERE / "ledger-retry.json"
ap = argparse.ArgumentParser(); ap.add_argument("--commit", required=True); ap.add_argument("--send", action="store_true"); ap.add_argument("--tag", default="retry1"); ap.add_argument("only", nargs="*")
a = ap.parse_args()
RAW = f"https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/{a.commit}/answers/descriptors/"
manifest = json.loads((HERE / "manifest.json").read_text())

def signer():
    if WALLET_FILE.is_symlink() or WALLET_FILE.stat().st_mode & 0o077:
        raise SystemExit("signer file must be private mode 600")
    entries = [l.partition("=")[2].strip().strip("\"'") for l in WALLET_FILE.read_text().split("\n") if l.startswith("TELEGRAPH_PRIVATE_KEY=")]
    if len(entries) != 1: raise SystemExit("signer variable missing")
    account = chain.Account.from_key(entries[0]); entries.clear()
    if account.address.lower() != chain.OWNER.lower(): raise SystemExit("signer identity mismatch")
    return account

def balances():
    eth = int(chain.rpc("eth_getBalance", [chain.OWNER, "latest"]), 16) / 1e18
    usdc = int(chain.rpc("eth_call", [{"to": chain.USDC, "data": "0x70a08231" + "0" * 24 + chain.OWNER[2:].lower()}, "latest"]), 16) / 1e6
    return eth, usdc

chain.LEDGER = LEDGER
eth, usdc = balances()
print(f"wallet {chain.OWNER[:8]}...{chain.OWNER[-4:]}  ETH {eth:.4f}  test USDC {usdc:.4f}")
account = signer() if a.send else None
for m in manifest:
    slug = m["slug"]
    if a.only and slug not in a.only: continue
    key = f"registerMiner|{slug}|{a.tag}"
    ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {}
    if ledger.get(key, {}).get("state") == "confirmed": print(slug, "already confirmed", ledger[key]["hash"]); continue
    url = RAW + slug + ".yaml"
    body = None
    for _ in range(6):
        try: body = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8.5.0"}), timeout=30).read(); break
        except Exception: time.sleep(5)
    if body is None or hashlib.sha256(body).hexdigest() != m["sha256"]:
        print(slug, "RAW URL does not serve the registered bytes; stop"); sys.exit(2)
    data = chain.calldata(SIG, TYPES, [url, bytes.fromhex(m["sha256"]), chain.Web3.to_checksum_address(m["fee_address"]) if hasattr(chain, "Web3") else m["fee_address"], int(m["min_price_usdc"]), m["intents"]])
    try:
        rid = chain.rpc("eth_call", [{"from": chain.OWNER, "to": chain.DIAMOND, "data": data}, "latest"])
    except RuntimeError as e:
        print(f"{slug:28} dry run REVERTS: {e}"); continue
    print(f"{slug:28} dry run ok, would be registration {int(rid, 16)}")
    if not a.send: continue
    with chain.wallet_lock("answers-register", wait=600):
        ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {}
        chain.send(key, chain.DIAMOND, data, account, ledger)
    time.sleep(2)
