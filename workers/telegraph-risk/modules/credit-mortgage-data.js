// Fannie Mae public procedures and examples, retrieved independently in g9.
export default {
  "sources": {
    "fannie_selection": {
      "url": "https://selling-guide.fanniemae.com/sel/b3-5.1-02/determining-credit-score-mortgage-loan",
      "retrieved_at": "2026-11-12T21:00:16.845764+00:00",
      "body_sha256": "315fb2c5d2801116489e80973ce5e4db5d9ef164b2b6316c8eaba66563c8bc25",
      "publication_date": "2026-04-22",
      "reuse_basis": "Facts and procedures only, 17 USC 102(b); publisher prose/HTML is not licensed for republication."
    },
    "fannie_requirements": {
      "url": "https://selling-guide.fanniemae.com/sel/b3-5.1-01/general-requirements-credit-scores",
      "retrieved_at": "2026-11-12T21:00:18.686670+00:00",
      "body_sha256": "9e02f0432b34b729f8bae00f7510dda33c2d687f06091bc4127eefeb59640fe7",
      "publication_date": "2026-11-04",
      "reuse_basis": "Facts and procedures only, 17 USC 102(b); publisher prose/HTML is not licensed for republication."
    },
    "experian_mortgage": {
      "url": "https://www.experian.com/blogs/ask-experian/which-credit-scores-do-mortgage-lenders-use/",
      "retrieved_at": "2026-11-12T21:00:20.339437+00:00",
      "body_sha256": "5a347e6142c39c7d7edd9b3c7c68abaa318eb013c4df412479c5b9f8e45b19d6",
      "publication_date": "2026-10-19",
      "reuse_basis": "Facts and procedures only, 17 USC 102(b); publisher prose/HTML is not licensed for republication."
    }
  },
  "examples": [
    {
      "id": "tied_low",
      "borrowers": [
        [
          700,
          680,
          680
        ]
      ],
      "selected": [
        680
      ],
      "representative": 680,
      "average": null,
      "published_average": null
    },
    {
      "id": "tied_high",
      "borrowers": [
        [
          700,
          700,
          680
        ]
      ],
      "selected": [
        700
      ],
      "representative": 700,
      "average": null,
      "published_average": null
    },
    {
      "id": "single",
      "borrowers": [
        [
          590,
          605,
          648
        ]
      ],
      "selected": [
        605
      ],
      "representative": 605,
      "average": null,
      "published_average": null
    },
    {
      "id": "two_three",
      "borrowers": [
        [
          590,
          605,
          648
        ],
        [
          661,
          693,
          693
        ]
      ],
      "selected": [
        605,
        693
      ],
      "representative": 605,
      "average": 649,
      "published_average": 649
    },
    {
      "id": "two_mixed",
      "borrowers": [
        [
          590,
          605
        ],
        [
          661,
          693,
          693
        ]
      ],
      "selected": [
        590,
        693
      ],
      "representative": 590,
      "average": 641.5,
      "published_average": 642
    }
  ]
};
