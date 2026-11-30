// Public numeric band facts checked against retained HTTP sources.
export default {
  "tables": {
    "fico_base": [
      {
        "minimum": 300,
        "maximum": 579,
        "label": "Poor"
      },
      {
        "minimum": 580,
        "maximum": 669,
        "label": "Fair"
      },
      {
        "minimum": 670,
        "maximum": 739,
        "label": "Good"
      },
      {
        "minimum": 740,
        "maximum": 799,
        "label": "Very Good"
      },
      {
        "minimum": 800,
        "maximum": 850,
        "label": "Exceptional"
      }
    ],
    "vantage_modern": [
      {
        "minimum": 300,
        "maximum": 600,
        "label": "Subprime"
      },
      {
        "minimum": 601,
        "maximum": 660,
        "label": "Near Prime"
      },
      {
        "minimum": 661,
        "maximum": 780,
        "label": "Prime"
      },
      {
        "minimum": 781,
        "maximum": 850,
        "label": "Super Prime"
      }
    ]
  },
  "sources": {
    "fico_bands": {
      "name": "fico bands",
      "url": "https://www.myfico.com/credit-education/what-is-a-fico-score",
      "body_sha256": "5790651cf7c7f8f0ca99ca8d30fc3e1f6156816147954693232521306d1fe8da",
      "fetched_at": "2026-11-12T14:19:00.995413+00:00",
      "license": "Numeric reference facts and short category names only; page text remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Dated public band specification, not an observed borrower score"
    },
    "experian_bands": {
      "name": "experian bands",
      "url": "https://www.experian.com/blogs/ask-experian/credit-education/score-basics/what-is-a-good-credit-score/",
      "body_sha256": "9e9d8781b4ed016ceec7716abb201fcb82c8499e1bc6da2d258a528cf8daa76d",
      "fetched_at": "2026-11-12T14:19:02.019802+00:00",
      "license": "Numeric reference facts and short category names only; page text remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Dated public band specification, not an observed borrower score"
    },
    "capitalone_bands": {
      "name": "capitalone bands",
      "url": "https://www.capitalone.com/learn-grow/money-management/what-is-a-good-credit-score/",
      "body_sha256": "35d11d4107824e81906bee5c8d7999666a5a302fa5502400c75434168c5b72fc",
      "fetched_at": "2026-11-12T14:21:31.446135+00:00",
      "license": "Numeric reference facts and short category names only; page text remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Dated public band specification, not an observed borrower score"
    }
  }
};
