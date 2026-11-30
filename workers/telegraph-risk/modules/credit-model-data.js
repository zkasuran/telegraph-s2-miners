// Factual numeric specifications; no borrower scores or generated training data.
export default {
  "fico_versions": {
    "base": [
      "2",
      "3",
      "4",
      "5",
      "8",
      "9",
      "10",
      "10T"
    ],
    "auto": [
      "2",
      "4",
      "5",
      "8",
      "9",
      "10"
    ],
    "bankcard": [
      "2",
      "4",
      "5",
      "8",
      "9",
      "10"
    ]
  },
  "ranges": {
    "fico_base": [
      300,
      850
    ],
    "fico_industry": [
      250,
      900
    ],
    "vantage_legacy": [
      501,
      990
    ],
    "vantage_modern": [
      300,
      850
    ]
  },
  "sources": {
    "fico_versions": {
      "name": "FICO published score versions",
      "url": "https://www.myfico.com/credit-education/credit-scores/fico-score-versions",
      "body_sha256": "feaa8521d98813cdd7a1b20be0d099da9daa22578112a89d2a486682b0aec316",
      "fetched_at": "2026-11-04T14:41:01.731594+00:00",
      "license": "Numeric facts and model identifiers only; website text remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Dated public scoring-model specification, not a consumer credit report"
    },
    "experian_good": {
      "name": "Experian published credit-score education",
      "url": "https://www.experian.com/blogs/ask-experian/credit-education/score-basics/what-is-a-good-credit-score/",
      "body_sha256": "0154c65f8b0b481dbc631938ed54d722dc47d15053da359dec4d3318256e2282",
      "fetched_at": "2026-11-04T14:41:46.528241+00:00",
      "license": "Numeric facts and model identifiers only; website text remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Dated public scoring-model specification, not a consumer credit report"
    }
  }
};
