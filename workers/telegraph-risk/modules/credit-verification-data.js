// Source-checked criteria and excluded-input categories only.
export default {
  "facts": {
    "minimum_requirements": {
      "scope": "FICO published minimum criteria; rare version-dependent qualification variations exist",
      "minimum_open_account_months": 6,
      "maximum_months_since_an_account_reported": 6,
      "deceased_indication_allowed": false,
      "requirements_combination": "AND",
      "same_account_may_satisfy_both_account_criteria": true,
      "source_names": [
        "fico_minimum",
        "experian_build"
      ],
      "independent_check_scope": "Experian corroborates both six-month account criteria; deceased and same-account clauses are FICO-source only"
    },
    "soft_inquiries": {
      "scope": "FICO non-counted inquiry categories; not hard credit-application inquiries",
      "counted_in_fico_score": false,
      "categories": [
        "consumer-initiated report check",
        "promotional/pre-approved offer",
        "administrative/existing-account review",
        "employer-marked inquiry"
      ],
      "source_names": [
        "fico_exclusions",
        "experian_soft",
        "wiki_credit"
      ],
      "independent_check_scope": "Experian corroborates soft inquiry non-impact, self-checks, preapproval and account review; Wikipedia independently compiles consumer/employer/prescreened non-impact"
    },
    "excluded_income_employment": {
      "scope": "FICO scores; lenders and other scoring systems may consider these separately",
      "included_in_fico_score": false,
      "inputs": [
        "salary",
        "occupation",
        "title",
        "employer",
        "date employed",
        "employment history"
      ],
      "source_names": [
        "fico_exclusions",
        "wiki_credit"
      ],
      "independent_check_scope": "Wikipedia independently compiles income/employment exclusion; detailed occupation/title/date fields remain sourced directly to FICO"
    },
    "excluded_personal_age": {
      "scope": "FICO scores; personal age is distinct from credit-account age; other scores may differ",
      "included_in_fico_score": false,
      "inputs": [
        "personal age"
      ],
      "source_names": [
        "fico_exclusions",
        "experian_factors",
        "wiki_credit"
      ],
      "independent_check_scope": "Wikipedia corroborates personal-age exclusion; Experian independently confirms credit-account age is a FICO factor"
    },
    "hard_inquiry_duration": {
      "scope": "Hard inquiry credit-report retention versus FICO scoring consideration; not a promise about score recovery",
      "maximum_report_retention_months": 24,
      "fico_consideration_months": 12,
      "source_names": [
        "fico_inquiries",
        "experian_inquiries",
        "experian_multiple"
      ],
      "independent_check_scope": "FICO and Experian agree on two-year report retention and prior-12-month FICO consideration"
    },
    "hard_inquiry_impact": {
      "scope": "FICO describes less than five points for most people for one additional inquiry; not a fixed borrower-specific deduction",
      "typical_additional_inquiry_drop_less_than_points": 5,
      "fixed_point_deduction": false,
      "source_names": [
        "fico_inquiries",
        "experian_inquiries"
      ],
      "independent_check_scope": "FICO and Experian agree on variable impact and less-than-five-points general guidance"
    },
    "rate_shopping": {
      "scope": "FICO rate-shopping rules for qualifying auto, home/mortgage and student-loan inquiries; no exact named-version mapping or borrower-file calculation",
      "eligible_loan_categories": [
        "auto",
        "home/mortgage",
        "student"
      ],
      "same_loan_type_required": true,
      "older_formula_window_days": 14,
      "newest_formula_window_days": 45,
      "prior_to_scoring_buffer_days": 30,
      "exact_named_version_window_days": null,
      "combination_for_scoring_only": true,
      "source_names": [
        "fico_inquiries",
        "experian_multiple"
      ],
      "independent_check_scope": "FICO and Experian agree on 14/45-day formulas, 30-day buffer and categories; same-loan-type restriction is expressly documented by Experian"
    },
    "rate_shopping_exceptions": {
      "scope": "FICO inquiry deduplication does not extend to credit-card or personal-loan applications; no VantageScore claim",
      "excluded_loan_categories": [
        "credit card",
        "personal loan"
      ],
      "source_names": [
        "experian_inquiries",
        "experian_multiple"
      ],
      "independent_check_scope": "Direct Experian rule; FICO issuer guidance confirms the covered mortgage/auto/student categories but does not explicitly list these exclusions"
    }
  },
  "sources": {
    "fico_minimum": {
      "name": "fico minimum",
      "url": "https://www.myfico.com/credit-education/faq/scores/fico-score-requirements",
      "fetched_at": "2026-11-15T05:11:06.155466+00:00",
      "body_sha256": "9c66bb633f6cb9a5d234992ec016730d970be3ed24d70982ad43ad3294408eeb",
      "license": "Uncopyrightable criteria, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public model-rule reference, not consumer credit data or bureau authentication"
    },
    "fico_exclusions": {
      "name": "fico exclusions",
      "url": "https://www.myfico.com/credit-education/credit-scores/whats-not-in-your-credit-score",
      "fetched_at": "2026-11-15T05:11:03.509799+00:00",
      "body_sha256": "602418cc6ccf58bb166cbfee6542a1b4c9b36ff984902660d2d750518ae67de8",
      "license": "Uncopyrightable criteria, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public model-rule reference, not consumer credit data or bureau authentication"
    },
    "experian_build": {
      "name": "experian build",
      "url": "https://www.experian.com/blogs/ask-experian/how-long-does-it-take-to-build-credit/",
      "fetched_at": "2026-11-15T05:12:08.994849+00:00",
      "body_sha256": "202a8c80991361abbe0cbeb42af0f17c5d6ac29a5327c1b78afbda73644b269e",
      "license": "Uncopyrightable criteria, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public model-rule reference, not consumer credit data or bureau authentication"
    },
    "experian_soft": {
      "name": "experian soft",
      "url": "https://www.experian.com/blogs/ask-experian/what-is-a-soft-inquiry/",
      "fetched_at": "2026-11-15T05:12:11.202642+00:00",
      "body_sha256": "54e2b1c21687179a2b4ba5271eac60d8601455fd8bda6f7ac80fed266813d773",
      "license": "Uncopyrightable criteria, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public model-rule reference, not consumer credit data or bureau authentication"
    },
    "wiki_credit": {
      "name": "Wikipedia contributors, Credit score in the United States",
      "url": "https://en.wikipedia.org/wiki/Credit_score_in_the_United_States",
      "fetched_at": "2026-11-15T05:21:54.776095+00:00",
      "body_sha256": "5863b687a7cc1100d67a32895980d1ec7db502db9d7949828e0b5924aa320483",
      "license": "CC BY-SA 4.0; used only for corroborating facts, no prose adaptation",
      "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
      "license_clause": "Share and adapt, including commercially, with attribution and ShareAlike for adaptations; no article prose reproduced in answers",
      "scope": "Independent factual compilation; checked only the FICO exclusions and employer/consumer inquiry clauses"
    },
    "experian_factors": {
      "name": "Experian FICO factors",
      "url": "https://www.experian.com/blogs/ask-experian/credit-education/score-basics/what-affects-your-credit-scores/",
      "fetched_at": "2026-11-15T05:12:06.799707+00:00",
      "body_sha256": "41c16c465a955c488bb97d1a0c5299b9fb2550cf758875b5f2fdeb795ccbc728",
      "license": "Uncopyrightable criteria, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public model-rule reference, not consumer credit data or bureau authentication"
    },
    "fico_inquiries": {
      "name": "fico inquiries",
      "url": "https://www.myfico.com/credit-education/credit-reports/does-checking-credit-score-lower-it",
      "fetched_at": "2026-11-15T07:47:05.770323+00:00",
      "body_sha256": "960ca21630d4b45f3ee97c01853336a1370cc31f0ffac6d68fca00f01c72e6cd",
      "license": "Uncopyrightable factual durations, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public FICO inquiry-rule reference, not consumer credit data or authentication"
    },
    "experian_inquiries": {
      "name": "experian inquiries",
      "url": "https://www.experian.com/blogs/ask-experian/how-long-do-hard-inquiries-stay-on-your-credit-report/",
      "fetched_at": "2026-11-15T07:47:07.477581+00:00",
      "body_sha256": "513480f165d61ac2fc112d378c436e612297bc6d9ad11652d79c2ccb74c41ee1",
      "license": "Uncopyrightable factual durations, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public FICO inquiry-rule reference, not consumer credit data or authentication",
      "article_date": "2025-12-12"
    },
    "experian_multiple": {
      "name": "experian multiple",
      "url": "https://www.experian.com/blogs/ask-experian/do-multiple-loan-inquiries-affect-your-credit-score/",
      "fetched_at": "2026-11-15T07:52:28.365563+00:00",
      "body_sha256": "c4c0c0597bbb636ddb59fa8f53f5d687d4611d2d5fddf3b120ab2b383e31eb39",
      "license": "Uncopyrightable factual durations, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public FICO inquiry-rule reference, not consumer credit data or authentication",
      "article_date": "2024-08-30"
    },
    "experian_shopping": {
      "name": "experian shopping",
      "url": "https://www.experian.com/blogs/ask-experian/what-is-rate-shopping/",
      "fetched_at": "2026-11-15T07:47:09.874601+00:00",
      "body_sha256": "8f56ad2143071394735a14261ee5adcb0ed9792000f7309625eeda731b560340",
      "license": "Uncopyrightable factual durations, categories and procedures only; publisher prose remains copyrighted",
      "license_url": "https://www.law.cornell.edu/uscode/text/17/102",
      "license_clause": "17 USC 102(b): copyright does not extend to an idea, procedure, process, system, method of operation, concept, principle, or discovery.",
      "scope": "Public FICO inquiry-rule reference, not consumer credit data or authentication",
      "article_date": "2023-04-08"
    }
  }
};
