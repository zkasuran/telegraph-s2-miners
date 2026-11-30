// Structured CC-BY-SA-4.0 data, extracted from actual fetched sources.
export default {
  "services": {
    "ground": {
      "carrier": "UPS Ground",
      "max": 5
    },
    "three_day": {
      "carrier": "UPS 3 Day Select",
      "max": 3
    },
    "second_day": {
      "carrier": "UPS 2nd Day Air",
      "max": 2
    },
    "next_day": {
      "carrier": "UPS Next Day Air",
      "max": 1
    },
    "next_day_saver": {
      "carrier": "UPS Next Day Air Saver",
      "max": 1
    },
    "next_day_early": {
      "carrier": "UPS Next Day Air Early",
      "max": 1
    },
    "worldwide_expedited": {
      "carrier": "UPS Worldwide Expedited",
      "min": 2,
      "max": 5,
      "scope": "international"
    }
  },
  "unit": "business days",
  "as_of": "2026-11-09T18:29:50.307462+00:00",
  "data_license": "CC-BY-SA-4.0",
  "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
  "attribution": "United Parcel Service Wikipedia contributors; domestic upper bounds and Worldwide Expedited international range extracted into structured data. Business-day units and bounds independently cross-checked with Pitney Bowes. Modified representation; no endorsement.",
  "scope": "Published standard service estimates for eligible contiguous-US domestic or Worldwide Expedited international lanes; not route-specific availability or a guaranteed arrival. Domestic minima are unknown.",
  "sources": [
    {
      "url": "https://en.wikipedia.org/w/index.php?title=United_Parcel_Service&oldid=1384689598",
      "retrieval_url": "https://en.wikipedia.org/wiki/United_Parcel_Service",
      "role": "CC BY-SA licensed domestic upper bounds and international service range",
      "fetched_at": "2026-11-09T18:29:49.151858+00:00",
      "sha256": "11726dfe6e32aa52a272fd1aa4baa675fc7f8e1c01fc357ef62b65f4079cb852"
    },
    {
      "url": "https://www.pitneybowes.com/us/blog/ups-shipping-options.html",
      "role": "independent publisher business-day/unit cross-check; prose not reproduced",
      "fetched_at": "2026-11-09T18:29:50.307462+00:00",
      "sha256": "9239a26d6f662759dee8d0fd890e06b32ed279825de3d5118cee14de26f9a0fa"
    }
  ]
};
