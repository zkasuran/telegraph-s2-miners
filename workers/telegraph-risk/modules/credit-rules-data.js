// Source-checked reference facts; no generated borrower scores.
export default {
  "rules": [
    {
      "id": "paid_collections",
      "family": "FICO",
      "type": "base",
      "versions": [
        "9"
      ],
      "conditions": [
        "\\bcollections?\\b",
        "\\bpaid\\b"
      ],
      "source_quote": "Any third-party collections (including medical) that have been paid off no longer have a negative impact.",
      "source_names": [
        "fico_versions",
        "experian9"
      ]
    },
    {
      "id": "medical_collections",
      "family": "FICO",
      "type": "base",
      "versions": [
        "9"
      ],
      "conditions": [
        "\\bcollections?\\b",
        "\\bmedical\\b",
        "\\bunpaid\\b"
      ],
      "source_quote": "Unpaid medical collections will have less of a negative impact on FICO Score 9.",
      "source_names": [
        "fico_versions",
        "experian9"
      ]
    },
    {
      "id": "rent",
      "family": "FICO",
      "type": "base",
      "versions": [
        "9"
      ],
      "conditions": [
        "\\brent(?:al)?\\b"
      ],
      "source_quote": "Rental history, when it's reported, factors into the score.",
      "source_names": [
        "fico_versions",
        "experian9"
      ]
    },
    {
      "id": "trended",
      "family": "FICO",
      "type": "base",
      "versions": [
        "10T"
      ],
      "conditions": [
        "\\btrend(?:ed|ing|s)?\\b"
      ],
      "source_quote": "FICO Score 10T builds on FICO Score 10 by also assessing \"trended credit bureau data\" when determining your score.",
      "source_names": [
        "fico_versions",
        "experian9"
      ]
    },
    {
      "id": "payment_history",
      "family": "FICO",
      "type": null,
      "versions": null,
      "conditions": [
        "\\bpayment\\s+history\\b"
      ],
      "factor": "payment history",
      "published_weight_percent": 35,
      "source_names": [
        "fico_factors",
        "experian_factors_actual"
      ]
    },
    {
      "id": "amounts_owed",
      "family": "FICO",
      "type": null,
      "versions": null,
      "conditions": [
        "\\b(?:amounts?\\s+owed|utili[sz]ation|debt)\\b"
      ],
      "factor": "amounts owed",
      "published_weight_percent": 30,
      "source_names": [
        "fico_factors",
        "experian_factors_actual"
      ]
    },
    {
      "id": "length_history",
      "family": "FICO",
      "type": null,
      "versions": null,
      "conditions": [
        "\\b(?:length\\s+of\\s+credit\\s+history|credit\\s+history\\s+length)\\b"
      ],
      "factor": "length of credit history",
      "published_weight_percent": 15,
      "source_names": [
        "fico_factors",
        "experian_factors_actual"
      ]
    },
    {
      "id": "mix",
      "family": "FICO",
      "type": null,
      "versions": null,
      "conditions": [
        "\\bcredit\\s+mix\\b"
      ],
      "factor": "credit mix",
      "published_weight_percent": 10,
      "source_names": [
        "fico_factors",
        "experian_factors_actual"
      ]
    },
    {
      "id": "new_credit",
      "family": "FICO",
      "type": null,
      "versions": null,
      "conditions": [
        "\\b(?:new\\s+credit|hard\\s+inquir(?:y|ies))\\b"
      ],
      "factor": "new credit",
      "published_weight_percent": 10,
      "source_names": [
        "fico_factors",
        "experian_factors_actual"
      ]
    }
  ],
  "sources": {
    "fico_versions": {
      "name": "fico_versions",
      "url": "https://www.myfico.com/credit-education/credit-scores/fico-score-versions",
      "body_sha256": "c351cf9088e99aca32312249bbd5065ac07ae81bd72775d5e72355533e3b5a79",
      "fetched_at": "2026-11-11T21:32:42.207587+00:00",
      "license": "Website text copyrighted; short attributed factual quotations and uncopyrightable numeric facts only",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/107",
      "license_clause": "17 USC 107: fair use for criticism, comment, scholarship or research; bounded factual excerpts, no article reproduction.",
      "scope": "Dated public scoring-rule specification; not a consumer report"
    },
    "experian9": {
      "name": "experian9",
      "url": "https://www.experian.com/blogs/ask-experian/what-is-fico-score-9/",
      "body_sha256": "4f438ee0521091a371303ea6137ae8639cf94e7c5b7eb6bf966a6af34b2ae2ea",
      "fetched_at": "2026-11-11T21:32:47.207405+00:00",
      "license": "Website text copyrighted; short attributed factual quotations and uncopyrightable numeric facts only",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/107",
      "license_clause": "17 USC 107: fair use for criticism, comment, scholarship or research; bounded factual excerpts, no article reproduction.",
      "scope": "Dated public scoring-rule specification; not a consumer report"
    },
    "fico_factors": {
      "name": "fico_factors",
      "url": "https://www.myfico.com/credit-education/whats-in-your-credit-score",
      "body_sha256": "6df6648a1cbe06496e6fb2410360bb9b15469c084350ea758384160858fa18ea",
      "fetched_at": "2026-11-11T21:32:45.368821+00:00",
      "license": "Website text copyrighted; short attributed factual quotations and uncopyrightable numeric facts only",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/107",
      "license_clause": "17 USC 107: fair use for criticism, comment, scholarship or research; bounded factual excerpts, no article reproduction.",
      "scope": "Dated public scoring-rule specification; not a consumer report"
    },
    "experian_factors_actual": {
      "name": "experian_factors_actual",
      "url": "https://www.experian.com/blogs/ask-experian/credit-education/score-basics/what-affects-your-credit-scores/",
      "body_sha256": "2f9d6deb3fcf8014b9ec09bc9885a372ab67f801bf2aafbe2957e8cd8369a292",
      "fetched_at": "2026-11-11T21:34:07.260622+00:00",
      "license": "Website text copyrighted; short attributed factual quotations and uncopyrightable numeric facts only",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/107",
      "license_clause": "17 USC 107: fair use for criticism, comment, scholarship or research; bounded factual excerpts, no article reproduction.",
      "scope": "Dated public scoring-rule specification; not a consumer report"
    }
  }
};
