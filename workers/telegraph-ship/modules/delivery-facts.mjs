// Structured CC-BY-SA-4.0 data, extracted from actual fetched sources.
export default {
  "carrier": "FedEx Ground",
  "contiguous": {
    "min": 1,
    "max": 5
  },
  "alaska_hawaii": {
    "min": 3,
    "max": 7
  },
  "unit": "business days",
  "as_of": "2026-11-09T18:29:47.495072+00:00",
  "sources": [
    {
      "url": "https://en.wikipedia.org/w/index.php?title=FedEx_Ground&oldid=1378534530",
      "retrieval_url": "https://en.wikipedia.org/wiki/FedEx_Ground",
      "role": "CC BY-SA licensed range data",
      "fetched_at": "2026-11-09T18:29:45.199034+00:00",
      "sha256": "011db1e924bb75680870674760884c46d77acf49a58d1855af00a6969174bf91"
    },
    {
      "url": "https://developer.fedex.com/api/en-us/catalog/ship/v1/docs.html",
      "role": "carrier cross-check and business-day unit clarification; no copyrighted prose reproduced",
      "fetched_at": "2026-11-09T18:29:47.495072+00:00",
      "sha256": "bea5a1b12761b958bdf45bcdf5d27e170209177811e4b93a95078db9a487260c"
    }
  ],
  "data_license": "CC-BY-SA-4.0",
  "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
  "attribution": "FedEx Ground Wikipedia contributors; ranges extracted into structured data, business-day unit cross-checked with FedEx Ship API documentation. Modified representation; no endorsement.",
  "scope": "Published service-level estimate, not a ZIP-pair quote, tracking result, shipment verification or money-back guarantee."
};
