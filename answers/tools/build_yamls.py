#!/usr/bin/env python3
"""Build the YAML descriptors of the telegraph-answers miners into out/ and write manifest.json (slug, sha256, intents)."""
import hashlib, json, re, sys, urllib.request
from pathlib import Path
import yaml
HERE = Path(__file__).resolve().parent
OUT = HERE / "out"; OUT.mkdir(exist_ok=True)
BASE = "https://telegraph-answers.vercel.app"
REPO = "https://github.com/zkasuran/telegraph-s2-miners"
FEE = "0x8b224783fe5b3c52b7db0cb9b1754f8812b75287"

Q = {"name": "question", "type": "string", "intents": ["*"], "description": "The user's complete request in plain language, copied verbatim. Put the whole text here even when the other parameters are filled."}
Q2 = [{"name": "query", "type": "string", "intents": ["*"], "description": "Alias of question: the complete request, verbatim."},
      {"name": "prompt", "type": "string", "intents": ["*"], "description": "Alias of question: the complete request, verbatim."}]
def P(name, typ, desc): return {"name": name, "type": typ, "intents": ["*"], "description": desc}

MINERS = [
 dict(slug="0-zk-hashprice-calc", route="hashprice", name="Bitcoin hashprice calculator", intents=["MINING_HASHPRICE_VERIFY_GENERAL"],
      desc="Bitcoin mining hashprice from the figures in the question or from the chain. Hashprice = block reward x 144 blocks per day x BTC price / network hashrate. Reads the date, hashrate (EH/s), BTC price and miner size from the question. When only a block height is given it reads the block difficulty from mempool.space. Answers in USD per TH/s per day, USD per day for a stated miner or sats per PH/s per day.",
      ep="Computes Bitcoin hashprice. Send the whole question as question. It may state a date, a network hashrate in EH/s, a BTC price in USD, the size of a miner in TH/s or only a block height. Returns hashprice in USD per TH/s per day, the daily revenue of a stated miner and sats per PH/s per day.",
      params=[Q] + Q2 + [P("block_height", "integer", "Bitcoin block height, plain digits, when the question names one.")],
      out={"hashprice_sats_per_ph_day": "number", "hashprice_usd_per_th_day": "number", "hashprice_usd_per_ph_day": "number", "hashrate_eh_s": "number", "block_height": "integer", "daily_usd_for_miner": "number"}),
 dict(slug="0-zk-payment-check", route="payment", name="IBAN, ABA, card and BIN validity checks", intents=["PAYMENT_METHOD_VERIFY_GENERAL"],
      desc="Structural checks of payment identifiers by their published algorithms: IBAN (ISO 13616 mod-97 and country length), US ABA routing numbers (3-7-1 checksum), card numbers (Luhn and network length) and BIN lookups (network, issuer, country, type). Answers yes or no first when asked.",
      ep="Checks one payment identifier named in the question: an IBAN, an ABA routing number, a card number or a BIN. Send the whole question as question. Returns whether it is valid. A BIN lookup adds network, issuer and country. An IBAN check adds the country.",
      params=[Q] + Q2 + [P("bin", "string", "The first 6 to 8 digits of a card number, when the question asks for a BIN lookup.")],
      out={"valid": "boolean", "network": "string", "issuing_bank": "string", "issuing_country": "string", "card_type": "string", "country_code": "string"}),
 dict(slug="0-zk-worldbank-macro", route="macro", name="World Bank indicators by country and year", intents=["MACRO_ECONOMIC_INDICATOR_GENERAL"],
      desc="World Bank Open Data indicators for one country and year: consumer price inflation, unemployment, GDP in current US dollars, real GDP growth, GDP per capita, population, life expectancy, government debt and more. Concept questions about macroeconomic data are answered by a language model.",
      ep="Looks up a World Bank indicator for a country and year. Send the whole question as question, for example 'What was Malta's GDP in 2023?'. Returns the value with its unit and the year; without a year it returns the latest published value.",
      params=[Q] + Q2 + [P("indicator", "string", "The indicator named in the question, for example unemployment rate or inflation."), P("country", "string", "The country named in the question."), P("year", "integer", "The year asked about, 1960 to 2100. Omit it for the latest value.")],
      out={"rate_pct": "number", "value": "number", "year": "integer", "indicator_code": "string"}),
 dict(slug="0-zk-beacon-validator", route="validator", name="Ethereum beacon-chain validator state", intents=["VALIDATOR_PERFORMANCE_VERIFY_GENERAL"],
      desc="State of one Ethereum beacon-chain validator by index, read from public beacon APIs: status, slashed flag, effective balance, balance, activation epoch and exit epoch.",
      ep="Returns the state of one Ethereum validator. Send the whole question as question or the validator index as validator_index. Returns status, slashed, effective balance in gwei, balance, activation epoch and exit epoch.",
      params=[Q] + Q2 + [P("validator_index", "integer", "Beacon-chain validator index, plain digits.")],
      out={"effective_balance": "number", "status_value": "string", "slashed": "boolean", "activation_epoch": "integer", "exit_epoch": "integer", "balance_gwei": "number"}),
 dict(slug="0-zk-cve-nvd", route="cve", name="CVSS base score of a CVE from NVD", intents=["CVE_LOOKUP_CVSS"],
      desc="CVSS base score, severity, vector, description, publication date and references of a CVE from the NVD, with the CVE.org record as the fallback. CVSS v3.1 unless another version is asked for.",
      ep="Returns the CVSS base score of one CVE. Send the whole question as question or the identifier as cve_id. Returns cvss_score, severity, vector, description, published date and reference URLs.",
      params=[Q] + Q2 + [P("cve_id", "string", "CVE identifier such as CVE-2021-44228.")],
      out={"cvss_score": "number", "severity": "string", "cve_id": "string", "published": "string", "cvss_version": "string"}),
 dict(slug="0-zk-yield-llama", route="yield", name="DeFi pool APY from DefiLlama", intents=["CRYPTO_YIELD_RATE_GENERAL"],
      desc="Current APY and TVL of a DeFi pool named by project, asset and chain, from the DefiLlama yields index (15,000 pools: lending, staking, liquidity). Matches the highest-TVL pool when several share the name. Mechanism questions are answered by a language model.",
      ep="Returns the APY of one DeFi pool. Send the whole question as question (for example 'Current yield for USDC on aave-v3 on Ethereum?') or fill project, symbol and chain. Returns apy percent, supply_apy in basis points, TVL in USD and the pool id.",
      params=[Q] + Q2 + [P("project", "string", "DefiLlama project slug, for example aave-v3, lido, morpho-blue, curve-dex."), P("symbol", "string", "Asset or pool symbol, for example USDC or STETH."), P("chain", "string", "Chain name, for example Ethereum, Base, Solana, Arbitrum.")],
      out={"supply_apy": "number", "apy_percent": "number", "tvl_usd": "number", "project": "string", "symbol": "string", "chain": "string"}),
 dict(slug="0-zk-coin-market", route="finance", name="Crypto market data from CoinGecko", intents=["FINANCIAL_DATA_GENERAL"],
      desc="Price, market cap, 24 hour volume, all-time high and low, 24 hour range, supply and rank for the top 500 crypto assets, from CoinGecko with CoinPaprika as the fallback.",
      ep="Returns market data for one crypto asset. Send the whole question as question (for example 'What is the all-time high price of BNB in USD?') or the asset name as asset. Returns the figures asked for plus price, market cap and volume.",
      params=[Q] + Q2 + [P("asset", "string", "The asset name or ticker, for example Bitcoin or ADA.")],
      out={"market_cap_usd": "number", "volume_24h_usd": "number", "price_usd": "number", "all_time_high_usd": "number", "asset": "string", "metrics": "string"}),
 dict(slug="0-zk-research-wdi", route="research", name="Research synthesis with World Bank series", intents=["RESEARCH_SYNTHESIS_GENERAL"],
      desc="Research synthesis. Questions that combine World Bank WDI series, such as the female-minus-male life expectancy gap between two years, are computed from the series or from the observations quoted in the question. Other research questions are answered by a language model that cites no source it did not read.",
      ep="Answers a research question with a short synthesis. Send the whole question as question. Returns answer, the sources used and a one-sentence brief of at most 80 characters.",
      params=[Q] + Q2,
      out={"answer": "string", "brief": "string", "source_count": "integer", "sources": "array"}),
 dict(slug="0-zk-telegraph-docs", route="knowledge", name="Telegraph protocol knowledge from its documentation", intents=["TELEGRAPH_KNOWLEDGE_GENERAL"],
      desc="Answers questions about the Telegraph protocol (miners, intents, evaluators, bounties, registration, validation) from the public documentation at docs.telegraphprotocol.com. General-knowledge questions are answered by a language model. Sources are the documentation pages used.",
      ep="Answers a question about Telegraph or a general knowledge question. Send the whole question as question. Returns answer, a one-sentence brief of at most 80 characters, the topic (telegraph or general) and source URLs.",
      params=[Q] + Q2,
      out={"answer": "string", "brief": "string", "knowledge_topic": "string", "sources": "array"}),
 dict(slug="0-zk-code-llm", route="code", name="Code generation from a task description", intents=["CODE_GENERATION_GENERAL"],
      desc="Writes a working function for the task in the question. It uses the name and signature the task gives and keeps to the example asserts it states. Python 3.11 by default.",
      ep="Writes code for a programming task. Send the whole task text as question, including any 'interface' line and example assert. Returns a fenced code block.",
      params=[Q] + Q2,
      out={"answer": "string", "code": "string", "language": "string"}),
 dict(slug="0-zk-filing-edgar", route="filing", name="SEC EDGAR filings by company, form and date", intents=["REGULATORY_FILING_MONITOR_GENERAL"],
      desc="SEC EDGAR filings read from the EDGAR submissions API: the items reported by an 8-K filed on a given date, the fiscal year and filing date of the latest 10-K as of a date and the latest 10-Q or 8-K of a company. Companies are matched by ticker or name.",
      ep="Looks up an SEC filing. Send the whole question as question, for example 'What did the 2026-09-17 Form 8-K from ANALOG DEVICES INC (ADI) disclose?'. Returns the form, filing date, accession number, the 8-K items with their titles or the fiscal period of a 10-K.",
      params=[Q] + Q2 + [P("company", "string", "Company name or ticker as named in the question.")],
      out={"form": "string", "filing_date": "string", "accession": "string", "items": "array", "fiscal_period_end": "string", "company": "string"}),
 dict(slug="0-zk-contract-audit", route="audit", name="Smart contract security review with fetched source", intents=["SMART_CONTRACT_AUDIT_GENERAL"],
      desc="Security review of Solidity code. It fetches the pinned GitHub source or the verified source of a contract address first and then reviews it with a language model. Names the vulnerability class with its SWC id and the exact function. It quotes only code that exists in the fetched source.",
      ep="Audits Solidity code, a pinned source file or a contract address. Send the whole task text as question, including any pinned source URL and target function. Returns the finding with its fix and a risk level. When the question asks for JSON it returns that JSON.",
      params=[Q] + Q2,
      out={"answer": "string", "risk_level": "string", "sources": "array"}),

]

def params_block(params):
    return {"query": {"optional": params}}

def build(m):
    props = {k: {"type": v} for k, v in m["out"].items()}
    props.update({"answer": {"type": "string"}, "summary": {"type": "string"}, "confidence": {"type": "number"}})
    y = {
      "version": "1", "kind": "miner", "slug": m["slug"], "protocol": "generic", "name": m["name"], "description": m["desc"],
      "base_url": BASE, "auth": {"type": "none"}, "rate_limit_per_sec": 5, "cache_ttl_sec": 0, "circuit_threshold": 5, "circuit_cooldown_seconds": 30,
      "docs": {"website": BASE + "/", "repository": REPO},
      "endpoints": [{"path": "/" + m["route"], "external_path": "/" + m["route"], "method": "GET", "description": m["ep"], "intents": list(m["intents"]), "params": params_block(json.loads(json.dumps(m["params"])))}],
      "input_schema": {"type": "object", "properties": {p["name"]: {"type": ("integer" if p["type"] == "integer" else "string"), "description": p["description"]} for p in m["params"]}},
      "output_schema": {"type": "object", "properties": props},
      "semantics": {"signal_mapping": {"label_field": "answer", "reason_field": "summary", "confidence_field": "confidence"}, "supported_intents": list(m["intents"])},
    }
    return y

def dump(y):
    return yaml.safe_dump(y, sort_keys=False, width=120, allow_unicode=True)

if __name__ == "__main__":
    manifest = []
    for m in MINERS:
        text = dump(build(m))
        y = yaml.safe_load(text)
        assert y["slug"] == m["slug"] and re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", m["slug"])
        (OUT / f"{m['slug']}.yaml").write_text(text)
        manifest.append({"slug": m["slug"], "sha256": hashlib.sha256(text.encode()).hexdigest(), "intents": m["intents"], "fee_address": FEE, "min_price_usdc": 10000, "route": m["route"]})
        print(m["slug"].ljust(26), m["intents"], hashlib.sha256(text.encode()).hexdigest()[:12])
    (HERE / "manifest.json").write_text(json.dumps(manifest, indent=1))
