// SPDX-License-Identifier: MIT
// Exact GSA table-cell prose: U.S. government work, 17 USC 105.
// These are published category characteristics, not observed seat inventory.
export const GSA_COMPARISON = [
  {feature: "Best for", values: {
    _CA: "Maximizing agency cost savings; typically booked in advance.",
    YCA: "Last-minute or high-demand travel"
  }},
  {feature: "Cost", values: {
    _CA: "Lowest available contract price (varies by market, but often much cheaper)",
    YCA: "Standard negotiated contract rate"
  }},
  {feature: "Regulation rule", values: {
    _CA: "Mandatory to book if available and mission appropriate",
    YCA: "Fallback option when _CA is sold out"
  }},
  {feature: "Booking availability", values: {
    _CA: "Limited. Controlled by airline inventory and market demand.",
    YCA: "Guaranteed as long as any economy seat remains on the flight"
  }},
  {feature: "Service and perks", values: {
    _CA: "Full economy service",
    YCA: "Same as _CA"
  }}
];

export const GSA_COMPARISON_REVIEW = {
  source_url: "https://www.gsa.gov/travel/air-travel-city-pair-program/government-airfare-types",
  sha256: "5b781c671187ca10a35c39269ff8dcec5926c76b4e7f3041161f1871f4469e0d",
  fetched_at: "2026-11-09T01:31:28.571517+00:00",
  license: "U.S. government work; 17 USC 105; GSA website Reuse and copyright policy"
};
