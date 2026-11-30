// Published rates only. No retail credit model, invented quotes or source substitution.
const UA = 'zkasuran-Telegraph-S2-loan-audit/4.0 (published-rate lookup)';
const FED = 'https://www.federalreserve.gov/releases/h15/';
const G19 = 'https://www.federalreserve.gov/releases/g19/current/';
const RSS = 'https://freddiemac.gcs-web.com/rss/news-releases.xml';
const WB = 'https://api.worldbank.org/v2';
const SOFR = 'https://markets.newyorkfed.org/api/rates/secured/sofr/last/1.json';
const SOFRAI = 'https://markets.newyorkfed.org/api/rates/secured/sofrai/last/1.json';
const SOFR_METHODOLOGY = 'https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates';
const BOC = 'https://www.bankofcanada.ca/valet/observations/V121796,V39079,V39078/json?recent=3';
const BOE = 'https://www.bankofengland.co.uk/boeapps/database/Bank-Rate.asp';
const BOE_DATABASE = 'https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp';
const SONIA_METHOD = 'https://www.bankofengland.co.uk/markets/sonia-benchmark/sonia-key-features-and-policies';
const RIKSBANK = 'https://www.riksbank.se/en-gb/statistics/interest-rates-and-exchange-rates/policy-rate-deposit-and-lending-rate/';
const RIKSBANK_TERMS = 'https://www.riksbank.se/en-gb/about-the-riksbank/about-the-website/open-data--information-available-for-re-use/';
const SELIC_CATALOG = 'https://dadosabertos.bcb.gov.br/api/3/action/package_search?q=432';
const BOC_POLICY = 'https://www.bankofcanada.ca/core-functions/monetary-policy/key-interest-rate/';
const FED_CALENDAR = 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm';
const OFR_REFERENCE = 'https://www.financialresearch.gov/short-term-funding-monitor/datasets/fnyr/';
const OFR_SERIES = {sofr:['FNYR-SOFR-A','Secured Overnight Financing Rate'],obfr:['FNYR-OBFR-A','Overnight Bank Funding Rate']};
const ESTR_PAGE = 'https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/euro_short-term_rate/html/index.en.html';
const ECB_POLICY_PAGE = 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html';
const ECB = {
  'ecb-main': ['FM/D.U2.EUR.4F.KR.MRR_FR.LEV', 'ECB main refinancing operations fixed rate', 'Main refinancing operations'],
  'ecb-deposit': ['FM/D.U2.EUR.4F.KR.DFR.LEV', 'ECB deposit facility rate', 'Deposit facility'],
  'ecb-marginal': ['FM/D.U2.EUR.4F.KR.MLFR.LEV', 'ECB marginal lending facility rate', 'Marginal lending facility'],
  estr: ['EST/B.EU000A2X2A25.WT', 'Euro short-term rate (€STR)', 'Euro short-term rate']
};
const ECB_CURRENT_CODE={DFR:'ecb-deposit',MRR_FR:'ecb-main',MLFR:'ecb-marginal'};
const VERSION = 'loan-published-rates-2026-11-13-g12-instrument-validation';
const memo = new Map(), pending = new Map();
const sourceMemo = new Map(), sourcePending = new Map(), sourceFailures = new Map();
const COUNTRY = {
  'united states': 'US', usa: 'US', us: 'US',
  'united kingdom': 'GB', britain: 'GB', british:'GB', uk: 'GB', gb: 'GB',
  india: 'IN', brazil: 'BR', germany: 'DE', france: 'FR', japan: 'JP',
  china: 'CN', canada: 'CA', canadian:'CA', australia: 'AU', mexico: 'MX',
  'south africa': 'ZA', switzerland: 'CH', indonesia: 'ID',
  italy: 'IT', spain: 'ES', netherlands: 'NL', sweden: 'SE',
  'new zealand':'NZ', 'south korea':'KR', 'korea, rep.':'KR',
  kenya:'KE', peru:'PE', argentina:'AR', chile:'CL', malaysia:'MY',
  singapore:'SG', philippines:'PH', thailand:'TH', bangladesh:'BD', pakistan:'PK'
};
const ISO3={USA:'US',GBR:'GB',CAN:'CA',IND:'IN',BRA:'BR',DEU:'DE',FRA:'FR',JPN:'JP',CHN:'CN',AUS:'AU',MEX:'MX',ZAF:'ZA',CHE:'CH',IDN:'ID',ITA:'IT',ESP:'ES',NLD:'NL',SWE:'SE',NZL:'NZ',KOR:'KR',KEN:'KE',PER:'PE',ARG:'AR',CHL:'CL',MYS:'MY',SGP:'SG',PHL:'PH',THA:'TH',BGD:'BD',PAK:'PK'};
// Exact publisher country/economy names and codes, fetched 2026-11-09 from
// https://api.worldbank.org/v2/country?format=json&per_page=400 (CC BY 4.0).
// Aggregate rows (region.id === 'NA') are excluded; codes are WDI codes, not
// a claim that every territory has an ISO-assigned country identifier.
const COUNTRY_CATALOG = [["Aruba","AW","ABW"],["Afghanistan","AF","AFG"],["Angola","AO","AGO"],["Albania","AL","ALB"],["Andorra","AD","AND"],["United Arab Emirates","AE","ARE"],["Argentina","AR","ARG"],["Armenia","AM","ARM"],["American Samoa","AS","ASM"],["Antigua and Barbuda","AG","ATG"],["Australia","AU","AUS"],["Austria","AT","AUT"],["Azerbaijan","AZ","AZE"],["Burundi","BI","BDI"],["Belgium","BE","BEL"],["Benin","BJ","BEN"],["Burkina Faso","BF","BFA"],["Bangladesh","BD","BGD"],["Bulgaria","BG","BGR"],["Bahrain","BH","BHR"],["Bahamas, The","BS","BHS"],["Bosnia and Herzegovina","BA","BIH"],["Belarus","BY","BLR"],["Belize","BZ","BLZ"],["Bermuda","BM","BMU"],["Bolivia","BO","BOL"],["Brazil","BR","BRA"],["Barbados","BB","BRB"],["Brunei Darussalam","BN","BRN"],["Bhutan","BT","BTN"],["Botswana","BW","BWA"],["Central African Republic","CF","CAF"],["Canada","CA","CAN"],["Switzerland","CH","CHE"],["Channel Islands","JG","CHI"],["Chile","CL","CHL"],["China","CN","CHN"],["Cote d'Ivoire","CI","CIV"],["Cameroon","CM","CMR"],["Congo, Dem. Rep.","CD","COD"],["Congo, Rep.","CG","COG"],["Colombia","CO","COL"],["Comoros","KM","COM"],["Cabo Verde","CV","CPV"],["Costa Rica","CR","CRI"],["Cuba","CU","CUB"],["Curacao","CW","CUW"],["Cayman Islands","KY","CYM"],["Cyprus","CY","CYP"],["Czechia","CZ","CZE"],["Germany","DE","DEU"],["Djibouti","DJ","DJI"],["Dominica","DM","DMA"],["Denmark","DK","DNK"],["Dominican Republic","DO","DOM"],["Algeria","DZ","DZA"],["Ecuador","EC","ECU"],["Egypt, Arab Rep.","EG","EGY"],["Eritrea","ER","ERI"],["Spain","ES","ESP"],["Estonia","EE","EST"],["Ethiopia","ET","ETH"],["Finland","FI","FIN"],["Fiji","FJ","FJI"],["France","FR","FRA"],["Faroe Islands","FO","FRO"],["Micronesia, Fed. Sts.","FM","FSM"],["Gabon","GA","GAB"],["United Kingdom","GB","GBR"],["Georgia","GE","GEO"],["Ghana","GH","GHA"],["Gibraltar","GI","GIB"],["Guinea","GN","GIN"],["Gambia, The","GM","GMB"],["Guinea-Bissau","GW","GNB"],["Equatorial Guinea","GQ","GNQ"],["Greece","GR","GRC"],["Grenada","GD","GRD"],["Greenland","GL","GRL"],["Guatemala","GT","GTM"],["Guam","GU","GUM"],["Guyana","GY","GUY"],["Hong Kong SAR, China","HK","HKG"],["Honduras","HN","HND"],["Croatia","HR","HRV"],["Haiti","HT","HTI"],["Hungary","HU","HUN"],["Indonesia","ID","IDN"],["Isle of Man","IM","IMN"],["India","IN","IND"],["Ireland","IE","IRL"],["Iran, Islamic Rep.","IR","IRN"],["Iraq","IQ","IRQ"],["Iceland","IS","ISL"],["Israel","IL","ISR"],["Italy","IT","ITA"],["Jamaica","JM","JAM"],["Jordan","JO","JOR"],["Japan","JP","JPN"],["Kazakhstan","KZ","KAZ"],["Kenya","KE","KEN"],["Kyrgyz Republic","KG","KGZ"],["Cambodia","KH","KHM"],["Kiribati","KI","KIR"],["St. Kitts and Nevis","KN","KNA"],["Korea, Rep.","KR","KOR"],["Kuwait","KW","KWT"],["Lao PDR","LA","LAO"],["Lebanon","LB","LBN"],["Liberia","LR","LBR"],["Libya","LY","LBY"],["St. Lucia","LC","LCA"],["Liechtenstein","LI","LIE"],["Sri Lanka","LK","LKA"],["Lesotho","LS","LSO"],["Lithuania","LT","LTU"],["Luxembourg","LU","LUX"],["Latvia","LV","LVA"],["Macao SAR, China","MO","MAC"],["St. Martin (French part)","MF","MAF"],["Morocco","MA","MAR"],["Monaco","MC","MCO"],["Moldova","MD","MDA"],["Madagascar","MG","MDG"],["Maldives","MV","MDV"],["Mexico","MX","MEX"],["Marshall Islands","MH","MHL"],["North Macedonia","MK","MKD"],["Mali","ML","MLI"],["Malta","MT","MLT"],["Myanmar","MM","MMR"],["Montenegro","ME","MNE"],["Mongolia","MN","MNG"],["Northern Mariana Islands","MP","MNP"],["Mozambique","MZ","MOZ"],["Mauritania","MR","MRT"],["Mauritius","MU","MUS"],["Malawi","MW","MWI"],["Malaysia","MY","MYS"],["Namibia","NA","NAM"],["New Caledonia","NC","NCL"],["Niger","NE","NER"],["Nigeria","NG","NGA"],["Nicaragua","NI","NIC"],["Netherlands","NL","NLD"],["Norway","NO","NOR"],["Nepal","NP","NPL"],["Naoero","NR","NRU"],["New Zealand","NZ","NZL"],["Oman","OM","OMN"],["Pakistan","PK","PAK"],["Panama","PA","PAN"],["Peru","PE","PER"],["Philippines","PH","PHL"],["Palau","PW","PLW"],["Papua New Guinea","PG","PNG"],["Poland","PL","POL"],["Puerto Rico (US)","PR","PRI"],["Korea, Dem. People's Rep.","KP","PRK"],["Portugal","PT","PRT"],["Paraguay","PY","PRY"],["West Bank and Gaza","PS","PSE"],["French Polynesia","PF","PYF"],["Qatar","QA","QAT"],["Romania","RO","ROU"],["Russian Federation","RU","RUS"],["Rwanda","RW","RWA"],["Saudi Arabia","SA","SAU"],["Sudan","SD","SDN"],["Senegal","SN","SEN"],["Singapore","SG","SGP"],["Solomon Islands","SB","SLB"],["Sierra Leone","SL","SLE"],["El Salvador","SV","SLV"],["San Marino","SM","SMR"],["Somalia, Fed. Rep.","SO","SOM"],["Serbia","RS","SRB"],["South Sudan","SS","SSD"],["Sao Tome and Principe","ST","STP"],["Suriname","SR","SUR"],["Slovak Republic","SK","SVK"],["Slovenia","SI","SVN"],["Sweden","SE","SWE"],["Eswatini","SZ","SWZ"],["Sint Maarten (Dutch part)","SX","SXM"],["Seychelles","SC","SYC"],["Syrian Arab Republic","SY","SYR"],["Turks and Caicos Islands","TC","TCA"],["Chad","TD","TCD"],["Togo","TG","TGO"],["Thailand","TH","THA"],["Tajikistan","TJ","TJK"],["Turkmenistan","TM","TKM"],["Timor-Leste","TL","TLS"],["Tonga","TO","TON"],["Trinidad and Tobago","TT","TTO"],["Tunisia","TN","TUN"],["Turkiye","TR","TUR"],["Tuvalu","TV","TUV"],["Tanzania","TZ","TZA"],["Uganda","UG","UGA"],["Ukraine","UA","UKR"],["Uruguay","UY","URY"],["United States","US","USA"],["Uzbekistan","UZ","UZB"],["St. Vincent and the Grenadines","VC","VCT"],["Venezuela, RB","VE","VEN"],["British Virgin Islands","VG","VGB"],["Virgin Islands (U.S.)","VI","VIR"],["Viet Nam","VN","VNM"],["Vanuatu","VU","VUT"],["Samoa","WS","WSM"],["Kosovo","XK","XKX"],["Yemen, Rep.","YE","YEM"],["South Africa","ZA","ZAF"],["Zambia","ZM","ZMB"],["Zimbabwe","ZW","ZWE"]];
for (const [name,code,id] of COUNTRY_CATALOG) {
  COUNTRY[name.toLowerCase()]=code;
  ISO3[id]=code;
}
const COUNTRY_CODES=new Set(Object.values(COUNTRY));
const escapeRE=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const COUNTRY_RE=new RegExp(`(?<![\\p{L}\\p{N}])(?:${Object.keys(COUNTRY).sort((a,b)=>b.length-a.length).map(escapeRE).join('|')})(?![\\p{L}\\p{N}])`,'giu');
// Longest, non-overlapping names: Papua New Guinea does not also name Guinea;
// British Virgin Islands does not also name Britain. Separate countries still
// fail closed, including two explicitly supplied uppercase publisher codes.
function countryMentions(text) {
  const names=[...text.matchAll(COUNTRY_RE)];
  const codes=new Set(names.map(m=>COUNTRY[m[0].toLowerCase()]));
  for (const m of text.matchAll(/\b[A-Z]{2,3}\b/g)) {
    if (names.some(n=>m.index>=n.index && m.index<n.index+n[0].length)) continue;
    const code=ISO3[m[0]] || (COUNTRY_CODES.has(m[0])?m[0]:null);
    if (code) codes.add(code);
  }
  return codes;
}
function removeCountryNames(text) { return text.replace(COUNTRY_RE,' '); }
const WDI = {
  'FR.INR.LEND': {label:'Lending interest rate (%)',name:'Bank lending interest rate',kind:'nominal lending rate',convention:'Annual country lending interest rate indicator (%); not today\'s prime rate, consumer APR or personalized offer'},
  'FR.INR.DPST': {label:'Deposit interest rate (%)',name:'Bank deposit interest rate',kind:'commercial-bank deposit rate',convention:'Annual commercial or similar bank deposit-rate indicator (%); not a central-bank deposit facility rate or a loan offer'},
  'FR.INR.RINR': {label:'Real interest rate (%)',name:'Real lending interest rate',kind:'GDP-deflator-adjusted real lending rate',convention:'Annual lending interest rate adjusted for inflation measured by the GDP deflator (%); not nominal interest or a retail APR'},
  'FR.INR.LNDP': {label:'Interest rate spread (lending rate minus deposit rate, %)',name:'Lending-minus-deposit interest rate spread',kind:'published lending-minus-deposit spread',convention:'Published annual country lending-minus-deposit spread in percentage points; not a borrower margin or a loan quote'},
};
// A publisher-qualified indicator or an explicitly annual national/bank
// instrument identifies the WDI route. Central-bank facilities and retail
// offers are never inferred from a commercial-bank deposit indicator.
function selectWDI(text,country) {
  const publisher=/\b(?:world bank|wdi)\b/i.test(text);
  const annualInstrument=/\b(?:annual|yearly|national)\b/i.test(text) && /\b(?:lending|deposit|real|spread)\b/i.test(text);
  if (!publisher && !annualInstrument) return null;
   const productText=removeCountryNames(text).replace(/\b[A-Z]{2,3}\b/g,code=>ISO3[code] || COUNTRY_CODES.has(code)?' ':code);
   const excluded=/\b(?:apr|apy|ear|nominal compounded|effective annual|compounding|compounded|retail|personalized|personalised|my|mortgage|prime|sofr|sonia|riksbank|selic|policy|central bank|overnight|facility|bank of canada|bank of england|ecb)\b/i.test(productText);
  if (excluded) {
    if (publisher) throw new Error('worldbank_indicator_not_requested_product');
    return null;
  }
  if (!country) throw new Error('worldbank_country_required');
  const spread=/\bspread\b|\blending\s+(?:rate\s+)?minus\s+deposit\b/i.test(text);
  const real=/\breal\b/i.test(text),deposit=/\bdeposit\b/i.test(text),lending=/\blending\b/i.test(text);
  if (real && /\bnominal\b/i.test(text)) throw new Error('conflicting_worldbank_conventions');
  if (real && (spread || deposit) || !spread && deposit && lending) throw new Error('multiple_worldbank_indicators');
  const id=spread?'FR.INR.LNDP':real?'FR.INR.RINR':deposit?'FR.INR.DPST':lending?'FR.INR.LEND':null;
  if (!id) throw new Error('specific_worldbank_indicator_required');
   // An annual observation is identified by its exact calendar year, not by an
   // as-of day, quarter, period average, range, or the latest nonempty year.
   const years=[...text.matchAll(/\b((?:19|20)\d{2})\b/g)].map(m=>m[1]);
   if (new Set(years).size>1) throw new Error('single_worldbank_year_required');
   const year=years[0] || null;
   if (year && Number(year)>new Date().getUTCFullYear()) throw new Error('future_worldbank_year');
   if (/\b(?:historical|yesterday|last (?:month|year))\b/i.test(text) && !year) throw new Error('specific_worldbank_year_required');
   if (/\b(?:19|20)\d{2}[-/]\d|\b(?:19|20)\d{2}\s*[-/]?\s*Q[1-4]\b|\b(?:as of|on|before|after|since|until|through|between|during|from|to|previous|last|not|except|excluding)\b/i.test(productText)) throw new Error('unsupported_worldbank_period');
   let rest=text.replace(/\b(?:19|20)\d{2}\b/g,' ');
   rest=removeCountryNames(rest);
   rest=rest.replace(/\b[A-Z]{2,3}\b/g,' ').replace(/\b(?:what|which|is|are|was|were|the|a|an|of|for|in|as|latest|most|recent|available|current|national|country|annual|yearly|calendar|year|average|monthly|weekly|daily|quarterly|published|world|bank|wdi|banks|commercial|similar|nominal|lending|loan|interest|rate|rates|deposit|deposits|real|spread|minus|percent|percentage|points|basis|bps|per|annum|please)\b/gi,' ').replace(/[\s?,.()%-]/g,'');
  if(rest)throw new Error('unsupported_worldbank_selector');
   return {key:`wbi:${country}:${id}${year?':'+year:''}`,country,indicator:id,year,spread:0,text};
}
function prefixCountry(text) {
  const code=text.match(/^([A-Z]{2,3})\b/)?.[1];
  return ISO3[code] || (COUNTRY_CODES.has(code)?code:null);
}
function clean(text) {
  return text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|#160|#xA0);/gi, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
}
function dateISO(text) {
  const d = new Date(text);
  if (!Number.isFinite(d.getTime())) throw new Error('invalid_source_date');
  return d.toISOString().slice(0, 10);
}
function validDate(date, maxDays) {
  const age = (Date.now() - new Date(date + 'T00:00:00Z').getTime()) / 86400000;
  if (!Number.isFinite(age) || age < -1 || age > maxDays) throw new Error('source_observation_out_of_date');
}
function number(text) {
  if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error('invalid_published_rate');
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error('published_rate_out_of_range');
  return n;
}
function countryFrom(text, explicit = false) {
  const lc = text.toLowerCase().trim();
  if (explicit && /^[a-z]{2,3}$/i.test(lc)) return ISO3[lc.toUpperCase()] || (COUNTRY_CODES.has(lc.toUpperCase())?lc.toUpperCase():null);
  const countries=countryMentions(text);
  if (countries.size>1) throw new Error('conflicting_country');
  return countries.values().next().value || null;
}
export function selectLoan(url) {
  const path = url.pathname.replace(/\/+$/, '');
  const q = url.searchParams;
  for (const key of ['rate','country','question','query','q']) {
    if (q.getAll(key).length > 1) throw new Error('duplicate_selector');
  }
  const tail = path === '/loan' ? '' : decodeURIComponent(path.slice(6));
  const selectors = ['rate','question','query','q'].map(k => q.get(k)).filter(Boolean);
  if (tail) selectors.push(tail);
  const countryText = q.get('country') || '';
  const legacyCountryQuestion=/\b(?:what|rate|prime|mortgage|pmms|sofr|interest|lending)\b/i.test(countryText);
  if (countryText && !legacyCountryQuestion && !countryFrom(countryText,true)) throw new Error('invalid_country');
  if (legacyCountryQuestion && selectors.length) selectors.push(countryText);
  const text = selectors.join(' ') || countryText;
  if (text.length > 1024 || /[{}]|%7b|%7d/i.test(text)) throw new Error('invalid_selector');
  const explicitCountry = countryFrom(countryText,true);
  const inferredCountry = countryFrom(text);
  if (explicitCountry && inferredCountry && explicitCountry !== inferredCountry) throw new Error('conflicting_country');
   const mentionedCountries=countryMentions(text);
  if (mentionedCountries.size>1) throw new Error('conflicting_country');
  const country = explicitCountry || inferredCountry;
   const wdi=selectWDI(text,country);
   if(wdi)return wdi;
   // Non-annual instruments still have no historical source. Never substitute
   // today's benchmark or a country annual observation for a dated daily quote.
   if (/\b(?:19|20)\d{2}\b|\bhistorical\b|\byesterday\b|\blast (?:month|year)\b/i.test(text)) throw new Error('historical_rate_not_supported');
  // A spread changes the requested number. Only unambiguous percentage-point/bps
  // arithmetic is allowed; bare percent may mean relative percent and is refused.
  const spreadRE = /(?:\b(plus|minus)\b|([+−-]))\s*(\d+(?:\.\d+)?)\s*(percentage points?|percent points?|basis points?|bps?|pp)\b/gi;
  const spreads = [...text.matchAll(spreadRE)];
  let spread = 0;
  if (spreads.length) {
    const values = spreads.map(m => Number(m[3]) * (/basis|bp/i.test(m[4]) ? .01 : 1) * (m[1]?.toLowerCase()==='minus' || ['-','−'].includes(m[2]) ? -1 : 1));
    if (new Set(values).size !== 1 || Math.abs(values[0]) > 100) throw new Error('invalid_or_conflicting_spread');
    spread = values[0];
  }
  const rest = text.replace(spreadRE,'');
  const issuerShortCode=/\b(?:ecb|european central bank)\b/i.test(rest) && /\b(?:DFR|MRR_FR|MLFR)\b/i.test(rest);
  // Published APR, money-market annualization and effective annual yield are
  // different conventions. Do not answer a conversion with the unconverted rate.
  if (/\b(?:effective annual|annual effective|annual percentage yield|apy|ear)\b/i.test(rest)) throw new Error('effective_annual_conversion_not_published');
  if (/\b(?:plus|minus|spread|margin|markup)\b|\+\s*\d|\d\s*%/i.test(rest)) throw new Error('explicit_spread_unit_required');
   const consumer = /\b(?:personal loans?|credit[ -]cards?|auto loans?|car loans?)\b/i.test(rest);
    if (consumer) {
      if (/\b(?:nominal|compounded|compounding|simple interest|flat rate|monthly interest|daily interest)\b/i.test(rest)) throw new Error('consumer_nominal_conversion_not_published');
     if (country && country !== 'US') throw new Error('unsupported_consumer_rate_country');
     if (!country && !/\b(?:federal reserve|g[. ]?19|termcb[a-z0-9]*)\b/i.test(rest)) throw new Error('consumer_rate_country_required');
     if (/\b(?:my|me|personalized|personalised|retail|representative|quote|tesco|hsbc|santander|lloyds|chase|bank of america|capital one|citi|wells fargo|amex|american express|discover|barclays|used|finance compan(?:y|ies)|credit unions?|secured|unsecured)\b/i.test(rest)) throw new Error('unsupported_personalized_or_consumer_rate');
     if (familiesForConsumer(rest)) throw new Error('multiple_rate_series');
     if (spreads.length) throw new Error('consumer_apr_spread_not_supported');
     const groups = [ /\bpersonal loans?\b/i, /\bcredit[ -]cards?\b/i, /\b(?:auto loans?|car loans?)\b/i ].filter(re => re.test(rest));
     if (groups.length !== 1) throw new Error('multiple_consumer_products');
     const terms = [...rest.matchAll(/\b(\d+)\s*[- ]?\s*(?:months?|years?)\b/gi)].map(m => Number(m[1]) * (/years?/i.test(m[0]) ? 12 : 1));
     if (new Set(terms).size > 1) throw new Error('multiple_consumer_terms');
     if (/\bcredit[ -]cards?\b/i.test(rest)) {
       if (terms.length) throw new Error('credit_card_term_not_supported');
       const all = /\ball accounts?\b/i.test(rest), assessed = /\b(?:accounts? assessed interest|interest.assessed accounts?)\b/i.test(rest);
       if (all === assessed) throw new Error('credit_card_account_population_required');
       return {key:assessed?'g19:card-interest':'g19:card-all',country:'US',spread:0,text};
     }
     if (!/\b(?:commercial banks?|g[. ]?19|federal reserve|national average)\b/i.test(rest)) throw new Error('consumer_bank_population_required');
     if (!terms.length) throw new Error('consumer_loan_term_required');
     if (/\bpersonal loans?\b/i.test(rest)) {
       if (terms[0] !== 24) throw new Error('unsupported_personal_loan_term');
       return {key:'g19:personal24',country:'US',spread:0,text};
     }
     if (!/\bnew\b/i.test(rest)) throw new Error('new_car_product_required');
     if (![60,72].includes(terms[0])) throw new Error('unsupported_new_car_loan_term');
     return {key:'g19:auto'+terms[0],country:'US',spread:0,text};
   }
   if (/\b(?:apr|annual percentage rate|retail)\b/i.test(rest)) throw new Error('benchmark_is_not_consumer_apr');
   if (!/\b(?:sofr|secured overnight financing)\b/i.test(rest) && /\b(?:compounded|compounding|monthly interest|daily interest|actual\s*\/\s*(?:360|365)|30\s*\/\s*360)\b/i.test(rest)) throw new Error('benchmark_compounding_not_published');
   // Sveriges Riksbank also publishes under its Swedish name Riksbanken.
   // An explicit Swedish central-bank selector is not a consumer loan quote.
   const riksbank = /\briksbank(?:en)?\b/i.test(rest) ||
     (country === 'SE' && /\bcentral[- ]bank\b/i.test(rest));
   const families = [
    /\b(?:pmms|freddie\s*mac|mortgage(?:15|30)us|mortgage)\b/i,
     /\b(?:dprime|prime)\b/i, /\b(?:sofr|secured overnight financing)\b/i,
     /\b(?:sonia|sterling overnight index average)\b/i,
     riksbank ? /(?:)/ : /$a/,
     /\bselic\b/i,
     /\b(?:obfr|overnight bank funding)\b/i,
    /\b(?:dff|effr|federal funds|fed funds)\b/i,
     /\b(?:discount window|primary credit)\b/i,
     /\b(?:iorb|interest on reserve balances)\b/i,
     /\b(?:overnight reverse repurchase|on rrp|onrrp)\b/i,
     /\b(?:standing overnight repurchase|standing repo|srf)\b/i,
    issuerShortCode ? /(?:)/ : /\b(?:ecb|estr|euro short-term)\b|€STR/i,
    /\b(?:bank of england|boe|bank rate)\b/i.test(rest) && !riksbank && !/\b(?:sonia|sterling overnight index average)\b/i.test(rest) ? /\b(?:bank of england|boe|bank rate)\b/i : /$a/,
  ];
  if (families.filter(re=>re.test(rest)).length > 1) throw new Error('multiple_rate_series');
  const wrap = s => ({...s,spread,text});
   const foreign = country && country !== 'US';
   if (/\b(?:sonia|sterling overnight index average)\b/i.test(rest)) {
     if (country && country!=='GB') throw new Error('unsupported_sonia_country');
     if (/\b(?:term|forward|index|compounded|compounding|average|averages|policy|target|bank rate|simple|uncompounded|actual|act)\b|\b\d+\s*[- ]?\s*days?\b/i.test(rest.replace(/sterling overnight index average/gi,''))) throw new Error('unsupported_sonia_convention');
     return wrap({key:'sonia',country:'GB'});
   }
   if (riksbank) {
     if (country && country!=='SE') throw new Error('unsupported_riksbank_country');
     if (/\b(?:bank of england|boe)\b/i.test(rest)) throw new Error('multiple_rate_series');
     if (/\b(?:forecast|path|swestr|mortgage|retail|personal|commercial|apr|average|compounded|compounding)\b/i.test(rest)) throw new Error('unsupported_riksbank_instrument');
     const liquidity=/\bliquidity\b/i.test(rest),deposit=/\bdeposit\b/i.test(rest),lending=/\b(?:lending|loan)\b/i.test(rest),policy=/\b(?:policy|repo|bank rate)\b/i.test(rest);
     if (liquidity && (deposit || policy) || !liquidity && [deposit,lending,policy].filter(Boolean).length!==1) throw new Error('specific_riksbank_instrument_required');
     if (spreads.length) throw new Error('riksbank_transformation_not_supported');
     return wrap({key:liquidity?'se-liquidity':deposit?'se-deposit':lending?'se-lending':'se-policy',country:'SE'});
   }
   if (/\bselic\b/i.test(rest)) {
     if (country && country!=='BR') throw new Error('unsupported_selic_country');
     if (/\b(?:effective|overnight|daily|average|compounded|compounding|real|retail|personal|mortgage)\b/i.test(rest)) throw new Error('unsupported_selic_instrument');
     if (!/\b(?:target|meta)\b/i.test(rest)) throw new Error('selic_target_required');
     return wrap({key:'br-selic-target',country:'BR'});
   }
  if (/\b(?:pmms|freddie\s*mac|mortgage(?:15|30)us|mortgage)\b/i.test(rest)) {
    if (foreign) throw new Error('unsupported_mortgage_country');
    if (/\b(?:adjustable|variable|arm|jumbo|fha|va)\b/i.test(rest)) throw new Error('unsupported_mortgage_product');
    const fifteen=/\b(?:15|15-year|mortgage15us)\b/i.test(rest), thirty=/\b(?:30|30-year|mortgage30us)\b/i.test(rest);
    if (fifteen && thirty) throw new Error('multiple_mortgage_terms');
    if (fifteen) return wrap({key:'pmms15'});
    if (thirty) return wrap({key:'pmms30'});
    throw new Error('mortgage_term_required');
  }
  if (/\b(?:dprime|prime)\b/i.test(rest)) {
    if (country==='CA' || /\bbank of canada\b/i.test(rest)) return wrap({key:'ca-prime',country:'CA'});
    if (foreign) throw new Error('unsupported_prime_country');
    return wrap({key:'prime'});
  }
   if (/\b(?:sofr|secured overnight financing)\b/i.test(rest)) {
     if (foreign) throw new Error('unsupported_sofr_country');
     if (/\b(?:actual|act)\s*\/\s*(?!360\b)\d+\b|\b30\s*\/\s*360\b/i.test(rest)) throw new Error('unsupported_sofr_day_count_convention');
    if (/\b(?:term|forward|index)\b/i.test(rest)) throw new Error('unsupported_sofr_tenor');
    const days = [...rest.matchAll(/\b(\d+)\s*[- ]?\s*(?:calendar[ -]?)?days?\b/gi)].map(m => Number(m[1]));
    if (days.length || /\b(?:average|averages|compounded|compounding)\b/i.test(rest)) {
      if (new Set(days).size !== 1 || ![30,90,180].includes(days[0])) throw new Error('specific_sofr_average_tenor_required');
      if (!/\b(?:average|averages|compounded)\b/i.test(rest)) throw new Error('sofr_average_not_term_rate');
      if (/\b(?:overnight|monthly|quarterly|semiannual|semi-annual)\b/i.test(rest)) throw new Error('conflicting_sofr_convention');
      if (/\b(?:simple|uncompounded)\b|\b(?:without|no)\s+compounding\b/i.test(rest)) throw new Error('unsupported_sofr_compounding_convention');
      return wrap({key:'sofrai:'+days[0]});
    }
     return wrap({key:'sofr'});
   }
   if (/\b(?:obfr|overnight bank funding)\b/i.test(rest)) {
     if (foreign) throw new Error('unsupported_fed_country');
     if (/\b(?:term|average|compounded|index|target)\b|\b\d+\s*[- ]?\s*days?\b/i.test(rest)) throw new Error('unsupported_obfr_convention');
     return wrap({key:'obfr'});
   }
   if (/\b(?:dff|effr|federal funds|fed funds)\b/i.test(rest)) {
     if (foreign) throw new Error('unsupported_fed_country');
      if (/\b(?:target|policy|upper|lower|range|ceiling|floor)\b/i.test(rest)) {
       if (/\b(?:effective|effr|dff)\b/i.test(rest)) throw new Error('conflicting_fed_instruments');
       const upper=/\b(?:upper|ceiling)\b/i.test(rest),lower=/\b(?:lower|floor)\b/i.test(rest);
       if (upper && lower) throw new Error('single_target_bound_required');
       if (!upper && !lower && spreads.length) throw new Error('single_target_bound_required');
       return wrap({key:upper?'fed-upper':lower?'fed-lower':'fed-range'});
     }
     return wrap({key:'fedfunds'});
   }
   const administered = [
     ['fed-iorb',/\b(?:iorb|interest on reserve balances)\b/i],
     ['fed-onrrp',/\b(?:overnight reverse repurchase|on rrp|onrrp)\b/i],
     ['fed-srf',/\b(?:standing overnight repurchase|standing repo|srf)\b/i]
   ].filter(([,re])=>re.test(rest));
   if (administered.length) {
     if (foreign) throw new Error('unsupported_fed_country');
     return wrap({key:administered[0][0]});
   }
  if (/\b(?:discount window|primary credit)\b/i.test(rest)) {
    if (foreign) throw new Error('unsupported_fed_country');
    return wrap({key:'discount'});
  }
  if (issuerShortCode || /\b(?:ecb|estr|euro short-term)\b|€STR/i.test(rest)) {
    if (country && !['DE','FR','IT','ES','NL'].includes(country)) throw new Error('conflicting_ecb_country');
    if (issuerShortCode) {
      // A code is accepted only as one complete current issuer selector, not
      // as a substring in a comparison, dated query or transformed quote.
      const request=/^(?:(?:what is|report|give)\s+)?(?:the\s+)?(?:(?:current|latest)\s+)?(?:ecb|european central bank)(?:['’]s)?\s+(DFR|MRR_FR|MLFR)(?:\s+rate)?[?.]?$/i.exec(rest.trim());
      if (!request || spreads.length) throw new Error('unsupported_ecb_series_selector');
      return wrap({key:ECB_CURRENT_CODE[request[1].toUpperCase()],country:'EA'});
    }
    const ecbKeys = [
      ['estr',/\bestr\b|€STR|\beuro short-term\b/i],
      ['ecb-main',/\b(?:main refinancing|mro|mrr)\b/i],
      ['ecb-deposit',/\bdeposit\b/i],
      ['ecb-marginal',/\bmarginal lending\b/i]
    ].filter(([,re])=>re.test(rest));
    if (ecbKeys.length!==1) throw new Error('specific_ecb_instrument_required');
    return wrap({key:ecbKeys[0][0],country:'EA'});
  }
  if (country==='CA' && /\bbank rate\b/i.test(rest)) {
    if (/\b(?:target|policy|deposit)\b/i.test(rest)) throw new Error('multiple_canadian_instruments');
    return wrap({key:'ca-bank',country:'CA'});
  }
  if (/\b(?:bank of england|boe|bank rate)\b/i.test(rest)) {
    if (country && country!=='GB') throw new Error('unsupported_bank_rate_country');
    return wrap({key:'boe',country:'GB'});
  }
   if (country==='CA' && /\bdeposit\b/i.test(rest)) {
     if (/\b(?:prime|target|policy|bank rate|retail|savings|gic)\b/i.test(rest)) throw new Error('multiple_canadian_instruments');
     if (!/\b(?:bank of canada|central[ -]bank)\b/i.test(rest)) throw new Error('canadian_deposit_instrument_required');
      return wrap({key:'ca-deposit',country:'CA'});
   }
   if (country==='CA' && /\b(?:policy|target|overnight|bank of canada)\b/i.test(rest)) {
    if (/\bbank rate\b|\bdeposit\b/i.test(rest)) throw new Error('specific_canadian_instrument_required');
    return wrap({key:'ca-policy',country:'CA'});
  }
  if (/\b(?:policy|central bank|repo|selic|sonia|deposit|real interest)\b/i.test(rest)) throw new Error('unsupported_published_rate');
   if (spread) throw new Error('spread_requires_reference_rate');
   // The annual country indicator is only a match for a generic bank-lending
   // request. An unrecognised named instrument/product must not fall into it.
   let generic=rest;
   generic=removeCountryNames(generic);
   generic=generic.replace(/\b[A-Z]{2,3}\b/g,' ').replace(/\b(?:what|which|is|are|the|a|an|of|for|in|as|latest|available|current|national|country|annual|average|benchmark|published|bank|banks|lending|loan|loans|interest|rate|rates|percent|percentage|per|annum|world|data|open|please|quote|tell|me)\b/gi,' ').replace(/[\s?,.()%-]/g,'');
   if (generic) throw new Error('unsupported_published_rate');
  if (!text || country && /\b(?:bank|lending|loan|interest)\b/i.test(rest) || country && /^[a-z ]{2,24}$/i.test(rest)) {
    if (!country && text) throw new Error('country_required');
    return wrap({key:'wb:'+(country||'US'),country:country||'US'});
  }
  throw new Error('unsupported_published_rate');
}
function familiesForConsumer(text) {
  return /\b(?:prime|dprime|mortgage|pmms|sofr|sonia|sterling overnight index average|riksbank|selic|fed funds|federal funds|ecb|estr|bank rate|policy|discount window)\b/i.test(text);
}
const CONSUMER = {
  personal24: ['A21','A18b','24-month','US commercial banks 24-month personal loan APR',24],
  auto60: ['A16','A15','60-month','US commercial banks 60-month new car loan APR',60],
  auto72: ['A17','A15','72-month','US commercial banks 72-month new car loan APR',72],
  'card-all': ['A19','A18','All accounts','US commercial banks credit card APR, all accounts',null],
  'card-interest': ['A20','A18','Accounts assessed interest','US commercial banks credit card finance rate, accounts assessed interest',null],
};
export function parseG19(html,key) {
  const spec = CONSUMER[key];
  if (!spec) throw new Error('unknown_consumer_series');
  const table = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].find(m => /\bid=["']A13["']/.test(m[1]))?.[1];
  if (!table) throw new Error('g19_terms_table_missing');
  const header = id => clean(table.match(new RegExp(`<th\\b[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)<\\/th>`,'i'))?.[1] || '');
  if (!/^Terms of Credit Not seasonally adjusted\. Percent except as noted\.$/.test(header('A13')) || !/^Commercial bank interest rates/.test(header('A14'))) throw new Error('g19_table_metadata_mismatch');
  const note = clean(html.match(/<li\b[^>]*\bid=["']fn5a["'][^>]*>([\s\S]*?)<\/li>/i)?.[1] || '');
  if (!note.startsWith("Interest rates are annual percentage rates (APR) as specified by the Federal Reserve's Regulation Z.")) throw new Error('g19_apr_convention_missing');
  const [rowId,parent,label,name,months] = spec;
  const parentLabel = {A15:'New car loans',A18:'Credit card plans',A18b:'Personal loans'}[parent];
  if (header(parent) !== parentLabel) throw new Error('g19_product_metadata_mismatch');
  const row = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].find(m => new RegExp(`<th\\b[^>]*\\bid=["']${rowId}["']`).test(m[1]))?.[1];
  const th = row?.match(/<th\b[^>]*\bheaders=["']([^"']*)["'][^>]*>([\s\S]*?)<\/th>/i);
  if (!th || clean(th[2]) !== label || !th[1].split(/\s+/).includes(parent)) throw new Error('g19_row_metadata_mismatch');
  const dates = new Map();
  for (const m of table.matchAll(/<th\b[^>]*\bid=["']([^"']+)["'][^>]*\bheaders=["']([^"']+)["'][^>]*>([\s\S]*?)<\/th>/gi)) {
    const year = header(m[2]);
    const period = clean(m[3].replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,''));
    if (!/^\d{4}$/.test(year)) continue;
    const month = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(period);
    if (month >= 0) dates.set(m[1],{period:`${year}-${String(month+1).padStart(2,'0')}`,sort:`${year}-${String(month+1).padStart(2,'0')}-01`,frequency:'monthly'});
    else if (/^Q[1-4]$/.test(period)) dates.set(m[1],{period:`${year}-${period}`,sort:`${year}-${String(Number(period[1])*3-1).padStart(2,'0')}-01`,frequency:'quarterly'});
  }
  const obs = [];
  for (const m of row.matchAll(/<td\b[^>]*\bheaders=["']([^"']*)["'][^>]*>([\s\S]*?)<\/td>/gi)) {
    const ids = m[1].split(/\s+/), value=clean(m[2]);
    const d = ids.map(id => dates.get(id)).find(Boolean);
    // Publisher's final personal-loan cell contains a row-id typo (A20 rather
    // than A21). The validated enclosing row and product identify the series;
    // never identify it by this cell's erroneous row id alone.
    if (d && ids.includes('A13') && ids.includes('A14') && ids.includes(parent) && /^\d+(?:\.\d+)?$/.test(value)) obs.push({...d,rate:number(value)});
  }
  obs.sort((a,b) => b.sort.localeCompare(a.sort));
  if (!obs.length) throw new Error('g19_consumer_observation_missing');
  validDate(obs[0].sort,150);
  const release=clean(html.match(/Release Date[\s\S]*?<\/sup>:\s*([^<]+)/i)?.[1] || '');
  const publication_date=dateISO(release);
  validDate(publication_date,100);
  return {...obs[0],date:obs[0].period,name,months,publication_date,source_note:note};
}
export function parseFed(html, key) {
  const table = html.match(/<table\b[^>]*\bid=["']h15table["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if (!table) throw new Error('fed_table_not_found');
  const dates = new Map();
  for (const m of table.matchAll(/<th\b[^>]*\bid=["'](col\d+)["'][^>]*>([\s\S]*?)<\/th>/gi)) {
    const s = clean(m[2]);
    const d = s.match(/^(\d{4})\s+([A-Za-z]+)\s+(\d{1,2})$/);
    if (d) dates.set(m[1], dateISO(`${d[2]} ${d[3]}, ${d[1]}`));
  }
  const label = { prime:'Bank prime loan', fedfunds:'Federal funds (effective)', discount:'Discount window primary credit' }[key];
  const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  const row = rows.find(m => clean(m[1].match(/<th\b[^>]*>([\s\S]*?)<\/th>/i)?.[1] || '').startsWith(label));
  if (!row) throw new Error('fed_instrument_not_found');
  const obs = [];
  for (const m of row[1].matchAll(/<td\b[^>]*\bheaders=["']([^"']*)["'][^>]*>([\s\S]*?)<\/td>/gi)) {
    const col = m[1].match(/\bcol\d+\b/)?.[0], text = clean(m[2]);
    if (dates.has(col) && /^\d+(?:\.\d+)?$/.test(text)) obs.push({rate:number(text), date:dates.get(col)});
  }
  obs.sort((a,b) => b.date.localeCompare(a.date));
  if (!obs.length) throw new Error('fed_rate_unavailable');
  validDate(obs[0].date, 10);
  return {...obs[0], name:label, publication_date: dateISO(clean(html.match(/Release date:\s*([^<]+)/i)?.[1] || ''))};
}
export function parsePMMS(xml, term) {
  if (!/<rss\b/i.test(xml)) throw new Error('invalid_rss');
  const observations = [];
  for (const item of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const get = tag => clean(item[1].match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1] || '');
    const excerpt = get('description');
    if (!/Primary Mortgage Market Survey|PMMS/i.test(excerpt)) continue;
    const re = new RegExp(`${term}[- ]year\\s+(?:fixed[- ]rate\\s+)?mortgage(?:\\s*\\(FRM\\))?\\s+(?:averaged|averages|averaging|was|is)\\s+(\\d+(?:\\.\\d+)?)%`, 'i');
    const match = excerpt.match(re);
    if (!match) continue;
    const date = dateISO(get('pubDate'));
    const link = get('link');
    if (!link.startsWith('https://freddiemac.gcs-web.com/')) throw new Error('unexpected_rss_link');
    observations.push({rate:number(match[1]),date,title:get('title'),excerpt,link});
  }
  observations.sort((a,b) => b.date.localeCompare(a.date));
  if (!observations.length) throw new Error('requested_term_not_in_licensed_rss');
  validDate(observations[0].date, 10);
  return {...observations[0], name:`Freddie Mac ${term}-year fixed mortgage average (PMMS)`};
}
async function fetchSource(url, type='text') {
  let last;
  for (let attempt=0; attempt<2; attempt++) {
    try {
      const r = await fetch(url, {headers:{'User-Agent':UA, Accept:type==='json'?'application/json':type==='csv'?'text/csv':type==='xml'?'application/xml, text/xml;q=0.9':type==='rss'?'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8':'text/html'}, signal:AbortSignal.timeout(4500)});
      if (!r.ok) {
        if (![429,500,502,503,504].includes(r.status)) throw new Error('source_http_' + r.status);
        last = new Error('source_http_' + r.status);
      } else return type==='json' ? await r.json() : await r.text();
    } catch (e) { last=e; if (/^source_http_/.test(e.message)) throw e; }
    if (attempt===0) await new Promise(resolve => setTimeout(resolve, 600));
  }
  throw last;
}
async function source(url, type='text') {
  const hit = sourceMemo.get(url);
  if (hit && Date.now()-hit.at < 300000) return hit.body;
  const failure = sourceFailures.get(url);
  if (failure && Date.now()-failure.at < 30000) throw failure.error;
  if (sourcePending.has(url)) return sourcePending.get(url);
  const promise = fetchSource(url,type).then(body => {
    sourceMemo.set(url,{at:Date.now(),body}); sourceFailures.delete(url); return body;
  }).catch(error => {sourceFailures.set(url,{at:Date.now(),error});throw error;});
  sourcePending.set(url,promise);
  try { return await promise; } finally { sourcePending.delete(url); }
}
function response(o, selected, src, attribution, extra={}) {
  const summary = `${o.rate}% is the published ${o.name}; observation ${o.date}. This is a reference rate, not an individual loan offer. Source: ${src}.`;
  return { intent:'LOAN_INTEREST_RATE_QUOTE_GENERAL', status:'ok', supported:true,
    rate_pct:o.rate, unit:'percent', rate_name:o.name, observation_date:o.date,
    publication_date:o.publication_date || o.date, as_of:new Date().toISOString(),
    country_code:selected.country || 'US', year:o.date.slice(0,4), summary,
    confidence:0.95, source:src, attribution, version:VERSION, ...extra };
}
export function parseSOFRAI(data, days) {
  if (![30,90,180].includes(days)) throw new Error('unknown_sofr_average_tenor');
  const rows=(data.refRates||[]).filter(r=>r.type==='SOFRAI').sort((a,b)=>String(b.effectiveDate).localeCompare(String(a.effectiveDate)));
  const row=rows[0];
  if (!row || !/^\d{4}-\d{2}-\d{2}$/.test(row.effectiveDate)) throw new Error('sofr_average_observation_missing');
  validDate(row.effectiveDate,7);
  const value=row['average'+days+'day'];
  if (value==null || typeof value!=='number') throw new Error('sofr_average_field_missing');
  const start=new Date(row.effectiveDate+'T00:00:00Z');
  start.setUTCDate(start.getUTCDate()-days);
  return {rate:number(String(value)),date:row.effectiveDate,
    name:`${days}-calendar-day compounded SOFR average`,window_start_date:start.toISOString().slice(0,10)};
}
export function parseBOC(data, key) {
  const id={'ca-prime':'V121796','ca-policy':'V39079','ca-bank':'V39078'}[key];
  const detail=data.seriesDetail?.[id];
  const label={'ca-prime':/^Prime rate$/i,'ca-policy':/^Target for the overnight rate/i,'ca-bank':/^Bank Rate$/i}[key];
  if (!detail || detail.metadata?.unit!=='Percent' || !label?.test(detail.label) || detail.metadata.frequency!==(key==='ca-prime'?'Weekly':'Business daily')) throw new Error('canadian_series_metadata_mismatch');
  const rows=(data.observations||[]).filter(r=>r[id]?.v!=null).sort((a,b)=>String(b.d).localeCompare(String(a.d)));
  if (!rows.length || !/^\d{4}-\d{2}-\d{2}$/.test(rows[0].d)) throw new Error('canadian_observation_unavailable');
  validDate(rows[0].d,key==='ca-prime'?14:7);
  return {rate:number(rows[0][id].v),date:rows[0].d,
    name:key==='ca-prime'?'Canadian chartered banks prime rate (weekly posted rate)':key==='ca-bank'?'Bank of Canada Bank Rate (one-day lending to financial institutions)':'Bank of Canada policy interest rate (overnight target)',
    series_id:id,frequency:detail.metadata.frequency};
}
export function ofrURL(key) {
  const start=new Date(Date.now()-14*86400000).toISOString().slice(0,10);
  return `https://data.financialresearch.gov/v1/series/full?mnemonic=${OFR_SERIES[key][0]}&start_date=${start}`;
}
export function parseOFR(data,key) {
  const [id,name]=OFR_SERIES[key]||[];
  const s=data?.[id],m=s?.metadata;
  if(!s || m?.mnemonic!==id || m.description?.name!==name || m.description.subtype!=='Interest Rate' || m.description.subsetting!=='None' || m.unit?.name!=='Percent' || m.unit.type!=='Rate' || m.unit.magnitude!==0 || m.unit.display_magnitude!==0 || m.schedule?.observation_frequency!=='Daily' || m.schedule.observation_period!=='Single Day' || m.release?.long_name!=='Federal Reserve Bank of New York Reference Rates' || m.release.href!=='/short-term-funding-monitor/datasets/fnyr/' || !m.rights?.description?.includes('newyorkfed.org/markets/reference-rates-terms-of-use'))throw new Error('ofr_reference_series_metadata_mismatch');
  if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(m.schedule.last_update))throw new Error('ofr_update_date_invalid');
  validDate(m.schedule.last_update.slice(0,10),7);
  if(!Array.isArray(s.timeseries?.aggregation))throw new Error('ofr_observations_missing');
  const rows=s.timeseries.aggregation.filter(r=>Array.isArray(r) && r.length===2 && /^\d{4}-\d{2}-\d{2}$/.test(r[0]) && typeof r[1]==='number').sort((a,b)=>b[0].localeCompare(a[0]));
  if(!rows.length || rows[0][0]>m.schedule.last_update.slice(0,10))throw new Error('ofr_observation_date_invalid');
  validDate(rows[0][0],7);
  return {rate:number(String(rows[0][1])),date:rows[0][0],name:name+(key==='sofr'?' (SOFR)':' (OBFR)'),publication_date:null,series_id:id,source_last_update:m.schedule.last_update,source_note:m.description.notes};
}
export function latestFedNote(html) {
  const links=[...html.matchAll(/href=["'](\/newsevents\/pressreleases\/monetary(\d{8})a1\.htm)["'][^>]*>\s*Implementation Note\s*<\/a>/gi)]
    .map(m=>({url:'https://www.federalreserve.gov'+m[1],date:`${m[2].slice(0,4)}-${m[2].slice(4,6)}-${m[2].slice(6,8)}`}))
    .filter(r=>new Date(r.date+'T00:00:00Z').getTime()<=Date.now()).sort((a,b)=>b.date.localeCompare(a.date));
  if (!links.length) throw new Error('fed_implementation_link_missing');
  validDate(links[0].date,100);
  return links[0];
}
function policyNumber(text) {
  const m=text.match(/^(\d+)-(\d+)\/(\d+)$/);
  return m ? number(String(Number(m[1])+Number(m[2])/Number(m[3]))) : number(text);
}
export function parseFedNote(html,note,key) {
  const text=clean(html);
  if (!text.includes('Implementation Note issued') || !/The Federal Reserve has made the following decisions/.test(text)) throw new Error('fed_implementation_title_missing');
  const title=clean(html.match(/<h3[^>]*>(Implementation Note issued[\s\S]*?)<\/h3>/i)?.[1]||'');
  if(dateISO(title.replace('Implementation Note issued','').trim())!==note.date)throw new Error('fed_implementation_date_mismatch');
  const effective=text.match(/Effective ([A-Za-z]+ \d{1,2}, \d{4}), the Federal Open Market Committee directs the Desk to:/)?.[1];
  if(!effective)throw new Error('fed_implementation_effective_date_missing');
  const date=dateISO(effective);
  if(new Date(date+'T00:00:00Z').getTime()>Date.now())throw new Error('fed_policy_not_yet_effective');
  const range=text.match(/maintain the federal funds rate in a target range of ([\d.\/-]+) to ([\d.\/-]+) percent/);
  if(!range)throw new Error('fed_target_range_missing');
  const lower=policyNumber(range[1]),upper=policyNumber(range[2]);
  if(lower>=upper)throw new Error('fed_target_bounds_invalid');
  const specs={
    'fed-upper':[upper,'Federal Reserve federal funds target upper bound'],
    'fed-lower':[lower,'Federal Reserve federal funds target lower bound'],
    'fed-iorb':[text.match(/interest rate paid on reserve balances at (\d+(?:\.\d+)?) percent/)?.[1],'Federal Reserve interest on reserve balances (IORB)'],
    'fed-onrrp':[text.match(/overnight reverse repurchase agreement operations at an offering rate of (\d+(?:\.\d+)?) percent/)?.[1],'Federal Reserve overnight reverse repurchase agreement offering rate'],
    'fed-srf':[text.match(/standing overnight repurchase agreement operations at a rate of (\d+(?:\.\d+)?) percent/)?.[1],'Federal Reserve standing overnight repurchase agreement rate']
  };
  if(key==='fed-range')return {lower,upper,date,publication_date:note.date,name:'Federal Reserve federal funds target range'};
  if(!specs[key] || specs[key][0]==null)throw new Error('fed_administered_rate_missing');
  return {rate:number(String(specs[key][0])),name:specs[key][1],date,publication_date:note.date,lower,upper};
}
export function currentCanadianDecision(html) {
  const table=html.match(/<table\b[^>]*\bid=["']target-table["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
  const row=table?.match(/<th\b[^>]*\bdata-date=["'](\d{4}-\d{2}-\d{2})["'][^>]*>[\s\S]*?<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/i);
  if(!row || !/Target \(%\)/.test(clean(table)))throw new Error('canadian_current_decision_missing');
  validDate(row[1],100);
  const path=`https://www.bankofcanada.ca/${row[1].slice(0,4)}/${row[1].slice(5,7)}/fad-press-release-${row[1]}/`;
  if(!html.includes(path))throw new Error('canadian_current_announcement_link_missing');
  if(!/a change takes effect the day after its announcement/.test(clean(html)))throw new Error('canadian_effective_date_convention_missing');
  const date=new Date(row[1]+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+1);
  if(date.getTime()>Date.now())throw new Error('canadian_decision_not_yet_effective');
  return {publication_date:row[1],effective_date:date.toISOString().slice(0,10),policy:number(clean(row[2])),url:path};
}
export function parseCanadianDeposit(html,decision,data) {
  const text=clean(html);
  const match=text.match(/target for the overnight rate[\s\S]{0,120}?to (\d+(?:\.\d+)?)%, with the Bank Rate at (\d+(?:\.\d+)?)% and the deposit rate at (\d+(?:\.\d+)?)%/);
  if(!match)throw new Error('canadian_announcement_rates_missing');
  const policy=parseBOC(data,'ca-policy'),bank=parseBOC(data,'ca-bank');
  if(number(match[1])!==decision.policy || number(match[1])!==policy.rate || number(match[2])!==bank.rate || policy.date<decision.effective_date || bank.date<decision.effective_date)throw new Error('canadian_announcement_daily_disagreement');
  const meta=html.match(/<meta\b[^>]*property=["']og:url["'][^>]*content=["']([^"']+)["']/i)?.[1];
  if(meta!==decision.url)throw new Error('canadian_announcement_identity_mismatch');
  return {rate:number(match[3]),name:'Bank of Canada deposit rate (central-bank administered rate)',date:decision.publication_date,publication_date:decision.publication_date,effective_date:decision.effective_date,verification_date:policy.date};
}
// RFC 4180 quoted fields; never infer a column position or unit from a number.
export function csvRows(text) {
  const rows=[]; let row=[],field='',quoted=false;
  for (let i=0;i<text.length;i++) {
    const c=text[i];
    if (c==='"') { if (quoted && text[i+1]==='"') { field+='"'; i++; } else quoted=!quoted; }
    else if (!quoted && c===',') { row.push(field);field=''; }
    else if (!quoted && c==='\n') { row.push(field.replace(/\r$/,'')); rows.push(row);row=[];field=''; }
    else field+=c;
  }
  if (quoted) throw new Error('malformed_source_csv');
  if (field || row.length) {row.push(field.replace(/\r$/,''));rows.push(row);}
  return rows;
}
export function parseECB(text, key) {
  const [series,name,title]=ECB[key], rows=csvRows(text), header=rows.shift();
  if (!header?.includes('TIME_PERIOD') || !header.includes('OBS_VALUE')) throw new Error('ecb_csv_headers_missing');
  const data=rows.filter(r=>r.length===header.length).map(r=>Object.fromEntries(header.map((h,i)=>[h,r[i]])));
  const expected=series.replace('/','.');
  const candidates=data.filter(r=>r.KEY===expected && r.OBS_STATUS==='A' && /^\d{4}-\d{2}-\d{2}$/.test(r.TIME_PERIOD) && /^(?:PCPA|PC)$/.test(r.UNIT||r.UNIT_MEASURE) && r.UNIT_MULT==='0' && r.TITLE.startsWith(title));
  candidates.sort((a,b)=>b.TIME_PERIOD.localeCompare(a.TIME_PERIOD));
  if (!candidates.length) throw new Error('ecb_series_metadata_or_observation_mismatch');
  validDate(candidates[0].TIME_PERIOD,7);
  return {rate:number(candidates[0].OBS_VALUE),date:candidates[0].TIME_PERIOD,name,series_id:expected};
}
export function parseBOE(html) {
  if (!/Current official Bank Rate/.test(html)) throw new Error('bank_rate_current_label_missing');
  const current=html.match(/class=["']stat-figure["'][^>]*>\s*(\d+(?:\.\d+)?)%/i)?.[1];
  const table=html.match(/<table\b[^>]*id=["']stats-table["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
  const row=table?.match(/<tr[^>]*>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i);
  if (!current || !row || number(current)!==number(clean(row[2]))) throw new Error('bank_rate_current_history_disagreement');
  const d=clean(row[1]).match(/^(\d{2}) ([A-Za-z]{3}) (\d{2})$/);
  if (!d) throw new Error('bank_rate_change_date_invalid');
  const date=dateISO(`${d[2]} ${d[1]}, ${Number(d[3])>=70?'19':'20'}${d[3]}`);
  if (new Date(date+'T00:00:00Z').getTime()>Date.now()) throw new Error('bank_rate_future_change_date');
  return {rate:number(current),date,name:'Bank of England official Bank Rate',publication_date:null};
}
export function soniaURL() {
  const start=new Date(Date.now()-14*86400000),months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const from=`${String(start.getUTCDate()).padStart(2,'0')}/${months[start.getUTCMonth()]}/${start.getUTCFullYear()}`;
  return `${BOE_DATABASE}?csv.x=yes&Datefrom=${from}&Dateto=now&SeriesCodes=IUDSOIA&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N`;
}
export function parseSONIA(text) {
  const rows=csvRows(text.replace(/^\uFEFF/,''));
  const header=rows.shift();
  if (header?.length!==2 || header[0]!=='DATE' || header[1]!=='IUDSOIA') throw new Error('sonia_series_header_mismatch');
  const seen=new Set(),observations=[];
  for (const row of rows) {
    if (row.length===1 && !row[0].trim()) continue;
    if (row.length!==2 || !/^\d{2} [A-Z][a-z]{2} \d{4}$/.test(row[0])) throw new Error('sonia_observation_metadata_mismatch');
    const date=dateISO(row[0]);
    if (seen.has(date) || date>new Date().toISOString().slice(0,10)) throw new Error('sonia_duplicate_or_future_date');
    seen.add(date);
    if (row[1]==='') continue;
    observations.push({rate:number(row[1]),date});
  }
  observations.sort((a,b)=>b.date.localeCompare(a.date));
  if (!observations.length) throw new Error('sonia_observation_missing');
  validDate(observations[0].date,7);
  return {...observations[0],name:'Sterling Overnight Index Average (SONIA)',series_id:'IUDSOIA'};
}
export function soniaXMLURL() {
  return soniaURL().replace('csv.x=yes','CodeVer=new&xml.x=yes').replace('&CSVF=TN&UsingCodes=Y','');
}
export function soniaTableURL() {
  // Exact latest-rate link published by the Bank's SONIA landing page.
  return 'https://www.bankofengland.co.uk/boeapps/database/fromshowcolumns.asp?Travel=NIxAZxSUx&FromSeries=1&ToSeries=50&DAT=RNG&FD=1&FM=Jan&FY=2020&TD=1&TM=Jan&TY=2040&FNY=Y&CSVF=TT&html.x=66&html.y=26&SeriesCodes=IUDSOIA&UsingCodes=Y&Filter=N&title=SONIA%20rate&VPD=Y';
}
export function parseSONIATable(html) {
  const table=html.match(/<table\b[^>]*\bid=["']stats-table["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if (!table || !/Daily Sterling overnight index average \(SONIA\) rate/.test(table) || !/>IUDSOIA<\//.test(table)) throw new Error('sonia_table_series_metadata_mismatch');
  const observations=new Map();
  for (const row of table.matchAll(/<tr\b[^>]*>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi)) {
    const parts=clean(row[1]).match(/^(\d{2}) ([A-Z][a-z]{2}) (\d{2})$/);
    if (!parts) throw new Error('sonia_table_date_invalid');
    const date=dateISO(`${parts[1]} ${parts[2]} 20${parts[3]}`);
    if (date>new Date().toISOString().slice(0,10) || observations.has(date)) throw new Error('sonia_table_duplicate_or_future_date');
    observations.set(date,{rate:number(clean(row[2])),date});
  }
  const latest=[...observations.values()].sort((a,b)=>b.date.localeCompare(a.date))[0];
  if (!latest) throw new Error('sonia_table_observation_missing');
  validDate(latest.date,7);
  return {...latest,name:'Sterling Overnight Index Average (SONIA)',series_id:'IUDSOIA',observations};
}
export function parseSONIAXML(xml) {
  if (!/<Envelope\b/.test(xml) || !/<Cube\b[^>]*\bSCODE="IUDSOIA"[^>]*\bDESC="Daily Sterling overnight index average \(SONIA\) rate"/.test(xml) || !/<Cube\b[^>]*\bFREQ_NAME="Daily"/.test(xml)) throw new Error('sonia_xml_series_metadata_mismatch');
  const last=xml.match(/\bLAST_OBS="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const observations=new Map();
  for (const tag of xml.matchAll(/<Cube\b[^>]*\bTIME="[^"]*"[^>]*>/g)) {
    const attr=name=>tag[0].match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
    const date=attr('TIME'),value=attr('OBS_VALUE'),updated=attr('LAST_UPDATED');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date||'') || dateISO(date)!==date || date>new Date().toISOString().slice(0,10) || observations.has(date) || attr('OBS_CONF')!=='N' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(updated||'')) throw new Error('sonia_xml_observation_metadata_mismatch');
    observations.set(date,{rate:number(value),date,source_last_update:updated,publication_date:updated.slice(0,10)});
  }
  const o=observations.get(last);
  if (!o || [...observations.keys()].some(date=>date>last)) throw new Error('sonia_xml_latest_observation_missing');
  validDate(o.date,7);validDate(o.publication_date,7);
  return {...o,name:'Sterling Overnight Index Average (SONIA)',series_id:'IUDSOIA',observations};
}
export function parseRiksbank(html,key) {
  const labels={'se-policy':['Policy rate',1],'se-deposit':['Deposit rate',3],'se-lending':['Lending rate',4],'se-liquidity':['Liquidity facility rate',5]};
  if (!labels[key]) throw new Error('unknown_riksbank_series');
  const table=[...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].find(m=>clean(m[1].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i)?.[1]||'')==='Policy rate, deposit and lending rate, liquidity facility rate')?.[1];
  if (!table) throw new Error('riksbank_policy_table_missing');
  const trs=[...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  const headers=[...trs[0][1].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(m=>clean(m[1]));
  if (headers.join('|')!=='Effective (DD/MM/YY)|Policy rate|Policy rate Change in %|Deposit rate|Lending rate|Liquidity facility rate') throw new Error('riksbank_table_headers_mismatch');
  let observation;
  for (const tr of trs.slice(1)) {
    const cells=[...tr[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(m=>clean(m[1]));
    if (cells.length!==6) throw new Error('riksbank_table_row_mismatch');
    const parts=cells[0].match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!parts) throw new Error('riksbank_effective_date_invalid');
    const date=`${parts[3]}-${parts[2].padStart(2,'0')}-${parts[1].padStart(2,'0')}`;
    if (dateISO(date)!==date) throw new Error('riksbank_effective_date_invalid');
    if (date>new Date().toISOString().slice(0,10)) continue;
    observation={rate:number(cells[labels[key][1]]),date,policy:number(cells[1])};
    break;
  }
  if (!observation) throw new Error('riksbank_effective_observation_missing');
  const current=html.match(/class=["']data-block__value["'][^>]*>\s*<span>\s*(\d+(?:\.\d+)?)\s*<\/span>\s*<span[^>]*>%<\/span>/i)?.[1];
  if (!current || number(current)!==observation.policy) throw new Error('riksbank_current_table_disagreement');
  return {...observation,name:'Sveriges Riksbank '+labels[key][0],effective_date:observation.date};
}
export function selicURL() {
  const start=new Date(Date.now()-14*86400000),end=new Date();
  const fmt=d=>`${String(d.getUTCDate()).padStart(2,'0')}/${String(d.getUTCMonth()+1).padStart(2,'0')}/${d.getUTCFullYear()}`;
  return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados?formato=json&dataInicial=${fmt(start)}&dataFinal=${fmt(end)}`;
}
export function parseSelic(data,catalog) {
  const m=catalog?.success && catalog.result?.count===1 && catalog.result.results?.[0];
  if (!m || m.codigo_sgs!=='432' || m.license_id!=='odc-odbl' || !m.isopen || !m.notes?.includes('Percentual ao ano') || !m.notes.includes('meta, definida pelo Copom')) throw new Error('selic_catalog_metadata_mismatch');
  if (!Array.isArray(data) || !data.length) throw new Error('selic_observation_missing');
  const observations=[],seen=new Set(),today=new Date().toISOString().slice(0,10);
  for (const row of data) {
    const parts=row.data?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!parts) throw new Error('selic_source_date_invalid');
    const date=`${parts[3]}-${parts[2]}-${parts[1]}`;
    if (dateISO(date)!==date || seen.has(date) || date>today) throw new Error('selic_duplicate_or_future_date');
    seen.add(date); observations.push({rate:number(row.valor),date});
  }
  observations.sort((a,b)=>b.date.localeCompare(a.date));
  validDate(observations[0].date,7);
  return {...observations[0],name:'Banco Central do Brasil Selic target rate (Copom)',series_id:'432'};
}
export function parseESTRPage(html) {
  if (!/Euro short-term rate \(€STR\)/.test(html)) throw new Error('estr_page_title_missing');
  const tables=[...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)];
  const table=tables.find(m=>/Reference date/.test(m[1]) && /Publication type/.test(m[1]))?.[1];
  if (!table) throw new Error('estr_table_missing');
  const rows=[...table.matchAll(/<tr\b[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi)];
  const values=Object.fromEntries(rows.map(m=>[clean(m[1]),clean(m[2])]));
  const date=values['Reference date']?.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!date || !['standard','republication'].includes(values['Publication type'])) throw new Error('estr_reference_metadata_missing');
  const iso=`${date[3]}-${date[2]}-${date[1]}`;
  validDate(iso,7);
  return {rate:number(values.Rate),date:iso,name:ECB.estr[1],series_id:ECB.estr[0].replace('/','.'),publication_date:null};
}
export function parseECBPolicyPage(html,key) {
  if (!['ecb-main','ecb-deposit','ecb-marginal'].includes(key) || !/Key ECB interest rates/.test(html)) throw new Error('ecb_policy_page_title_missing');
  const table=[...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].find(m=>/Date \(with effect from\)/.test(m[1]) && /Main refinancing operations/.test(m[1]))?.[1];
  if (!table) throw new Error('ecb_policy_table_missing');
  const header=clean(table.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i)?.[1]||'');
  if (!/Deposit facility Main refinancing operations Marginal lending facility/.test(header) || !/Fixed rate tenders Fixed rate Variable rate tenders Minimum bid rate/.test(header)) throw new Error('ecb_policy_header_mismatch');
  const rows=[...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(c=>clean(c[1]))).filter(r=>r.length===6 && /^\d{4}$/.test(r[0]));
  const observations=[];
  for(const row of rows) {
    const dm=row[1].match(/^(\d{1,2})\s+([A-Za-z]{3})\./);
    if(!dm)continue;
    const date=dateISO(`${dm[2]} ${dm[1]}, ${row[0]}`);
    if(new Date(date+'T00:00:00Z').getTime()>Date.now())continue;
    observations.push({rate:number(row[{'ecb-deposit':2,'ecb-main':3,'ecb-marginal':5}[key]]),date});
    // The table is a reverse chronological history. Only the newest effective
    // row is needed; older rows may use legacy tender regimes or negative rates.
    break;
  }
  if(!observations.length)throw new Error('ecb_current_effective_rate_missing');
  const o=observations[0];
  return {...o,effective_date:o.date,name:ECB[key][1],series_id:ECB[key][0].replace('/','.'),publication_date:null};
}
export function worldBankURL(selected) {
   const id=selected.indicator || 'FR.INR.LEND';
   return selected.year
     ? `${WB}/country/${selected.country}/indicator/${id}?format=json&per_page=100&date=${selected.year}`
     : `${WB}/country/${selected.country}/indicator/${id}?format=json&per_page=1&mrnev=1`;
}
export function parseWorldBank(data,selected) {
  const id=selected.indicator || 'FR.INR.LEND',spec=WDI[id];
  if(!spec || !Array.isArray(data) || data.length!==2 || !data[0] || !Array.isArray(data[1]))throw new Error('worldbank_indicator_unavailable');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data[0].lastupdated || '') || data[0].lastupdated>new Date().toISOString().slice(0,10))throw new Error('worldbank_update_date_invalid');
   const rows=data[1];
   if(selected.year && (Number(data[0].pages)>1 || rows.some(row=>row.date!==selected.year)))throw new Error('worldbank_requested_year_mismatch');
  for(const row of rows) {
    if(row.indicator?.id!==id || row.indicator.value!==spec.label || row.country?.id!==selected.country || !row.country.value || !/^[A-Z]{3}$/.test(row.countryiso3code || '') || !/^\d{4}$/.test(row.date) || Number(row.date)>new Date().getUTCFullYear())throw new Error('worldbank_series_metadata_mismatch');
    if(row.value!==null && (typeof row.value!=='number' || !Number.isFinite(row.value)))throw new Error('invalid_worldbank_observation');
  }
  const row=rows.filter(r=>r.value!==null).sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(!row)throw new Error(selected.year?'worldbank_requested_year_unavailable':'worldbank_indicator_unavailable');
  return {rate:row.value,date:row.date,name:`${spec.name} in ${row.country.value}`,country:row.country.value,iso3:row.countryiso3code,series_id:id,source_last_update:data[0].lastupdated};
}
async function read(selected) {
  if (selected.key==='sonia') {
    const csvSource=soniaURL(),csv=parseSONIA(await source(csvSource,'csv'));
    const tableSource=soniaTableURL(),table=parseSONIATable(await source(tableSource));
    // Public exports can reach different CDN edges at different times. Verify
    // the common dated observation, then retain the newest actually published
    // date. Never change a value to match another date or an evaluator label.
    const common=table.observations.get(csv.date);
    if (common && common.rate!==csv.rate || csv.date===table.date && csv.rate!==table.rate) throw new Error('sonia_source_formats_disagree');
    const o=table.date>=csv.date?table:csv,src=table.date>=csv.date?tableSource:csvSource;
    return response(o,selected,src,'SONIA and/or SONIA Compounded Index data licensed under the Open Government Licence v3.0 and copyright the Governor and Company of the Bank of England. The trade marks “Bank of England” and “SONIA” are registered trade marks of the Bank of England.',{
      publication_date:o.publication_date||null,effective_date:null,series_id:o.series_id,observation_frequency:'Business daily',
      source_last_update:o.source_last_update||null,source_last_update_timezone:'not specified in database export; original timestamp preserved',
      verification_sources:[csvSource,tableSource],source_format_observation_dates:{csv:csv.date,html:table.date},
      same_publisher_format_verification:common?'Common dated observation agrees; newest actually published source observation selected':'No overlapping latest CSV observation in table; newest source observation selected',
      rate_convention:'Published sterling overnight reference rate in percent; trimmed volume-weighted mean rounded by the administrator to four decimal places; not Bank Rate, Term SONIA, compounded yield or retail APR',
      source_methodology_url:SONIA_METHOD,compounding_conversion_applied:false,
      free_source_notice:'Database data is available by 10:00 on the working day after first publication; latest available observation is explicitly dated.',
      reuse_terms:'https://www.bankofengland.co.uk/legal'});
  }
  if (selected.key.startsWith('se-')) {
    const o=parseRiksbank(await source(RIKSBANK),selected.key);
    return response(o,selected,RIKSBANK,`Sveriges Riksbank, ${o.date}. Original published percentage unchanged. Open data reuse permitted without special consent; no official collaboration or partnership.`,{
      publication_date:null,effective_date:o.date,observation_frequency:'Policy decision',
      rate_convention:'Published central-bank administered rate in percent; observation_date is effective-from, not retrieval, retail APR or annual commercial-bank lending indicator',
      reuse_terms:RIKSBANK_TERMS,content_note:'Original rate unchanged; no policy-to-facility spread is inferred.'});
  }
  if (selected.key==='br-selic-target') {
    const src=selicURL(),catalog=await source(SELIC_CATALOG,'json');
    const o=parseSelic(await source(src,'json'),catalog);
    return response(o,selected,src,'Banco Central do Brasil, SGS series 432; Comitê de Política Monetária. Open Database License (ODbL) 1.0. Original published percentage unchanged; no endorsement.',{
      publication_date:null,effective_date:null,series_id:o.series_id,observation_frequency:'Daily',
      rate_convention:'Published Selic policy target in percent per annum; not the realized overnight Selic rate, a retail APR or a WDI real lending rate',
      catalog_source:SELIC_CATALOG,reuse_terms:'https://opendatacommons.org/licenses/odbl/1-0/',
      source_date_convention:'DD/MM/YYYY; request bounded through the current UTC calendar day; future observations rejected'});
  }
  if(OFR_SERIES[selected.key]) {
    const src=ofrURL(selected.key),o=parseOFR(await source(src,'json'),selected.key);
    return response(o,selected,src,`© ${o.date.slice(0,4)} Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org. https://www.newyorkfed.org/privacy/termsofuse. Republished by the Office of Financial Research. Original value unchanged.`,{
      series_id:o.series_id,publication_date:null,effective_date:o.date,
      source_last_update:o.source_last_update,source_last_update_timezone:'not specified by source; timestamp preserved verbatim',
      original_publisher:'Federal Reserve Bank of New York',republisher:'Office of Financial Research, U.S. Treasury',
      original_source:SOFR.replace('secured/sofr',selected.key==='sofr'?'secured/sofr':'unsecured/obfr'),
      source_dataset:OFR_REFERENCE,observation_frequency:'Business daily',
      rate_convention:'Published overnight volume-weighted median, annualized percent; not a retail APR, policy target or compounded average',
      source_methodology_notice:o.source_note,
      reference_rate_notice:`The ${selected.key.toUpperCase()} Data is subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible for publication of the ${selected.key.toUpperCase()} Data by zkasuran MetricWire, does not endorse any particular republication, and has no liability for your use.`,
      provider_notice:'zkasuran MetricWire is not affiliated with the New York Fed. The New York Fed does not sanction, endorse, or recommend any products or services offered by zkasuran MetricWire.',
      underlying_data_notice:selected.key==='sofr'?'SOFR Data is calculated using data provided under a license granted to the New York Fed by DTCC Solutions LLC, an affiliate of The Depository Trust & Clearing Corporation. Solutions, its affiliates, and third parties from which they obtained data have no liability for the content of this material.':null,
      content_note:'Miner-formatted excerpt of the original published observation; original value unchanged.',
      reuse_terms:'New York Fed content retains the same permissions, conditions and restrictions: https://www.newyorkfed.org/privacy/termsofuse'
    });
  }
  if(selected.key.startsWith('fed-')) {
    const note=latestFedNote(await source(FED_CALENDAR));
    const o=parseFedNote(await source(note.url),note,selected.key);
    if(selected.key==='fed-range')return {...unavailable('single_target_bound_required'),
      target_lower_pct:o.lower,target_upper_pct:o.upper,source:note.url,
      observation_date:o.date,publication_date:o.publication_date,
      summary:`${o.lower}%–${o.upper}% is the published federal funds target range, effective ${o.date}. A range is not a single rate_pct; specify the upper or lower bound.`,
      attribution:'Board of Governors of the Federal Reserve System. Public domain; https://www.federalreserve.gov/disclaimer.htm'};
    return response(o,selected,note.url,'Board of Governors of the Federal Reserve System, latest FOMC implementation note. Public domain; https://www.federalreserve.gov/disclaimer.htm',{
      effective_date:o.date,target_lower_pct:o.lower,target_upper_pct:o.upper,
      current_calendar_source:FED_CALENDAR,
      rate_convention:'Published administered annual percent; not the transaction-weighted effective federal funds rate or a retail APR',
      reuse_terms:'https://www.federalreserve.gov/disclaimer.htm'});
  }
  if(selected.key==='ca-deposit') {
    const decision=currentCanadianDecision(await source(BOC_POLICY));
    const o=parseCanadianDeposit(await source(decision.url),decision,await source(BOC,'json'));
    return response(o,selected,decision.url,'Bank of Canada. Original published value unchanged; no Bank endorsement. Content available free of charge at https://www.bankofcanada.ca/; https://www.bankofcanada.ca/terms/',{
      effective_date:o.effective_date,announcement_date:o.publication_date,
      verification_observation_date:o.verification_date,verification_source:BOC,
      current_policy_source:BOC_POLICY,observation_frequency:'Policy decision',
      rate_convention:'Published central-bank administered deposit rate, not a retail savings/deposit quote or overnight target',
      free_source_notice:'Bank of Canada data is available free of charge from https://www.bankofcanada.ca/',
      reuse_terms:'https://www.bankofcanada.ca/terms/'});
  }
  if (selected.key.startsWith('sofrai:')) {
    const days=Number(selected.key.slice(7)),o=parseSOFRAI(await source(SOFRAI,'json'),days);
    return response(o,selected,SOFRAI,`© ${o.date.slice(0,4)} Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org. https://www.newyorkfed.org/privacy/termsofuse. Not endorsed by the New York Fed.`,{
      rate_convention:`Published annualized ${days}-calendar-day backward-looking compounded SOFR average (Actual/360); not forward-looking Term SOFR, retail APR or effective annual yield`,
      publication_date:o.date,observation_frequency:'Business daily',
      averaging_window_calendar_days:days,window_start_date:o.window_start_date,
      window_end_exclusive_date:o.date,day_count_convention:'Actual/360',
      compounding_convention:'New York Fed business-day compounding; non-business-day interest accrues at the preceding business-day rate',
      compounding_conversion_applied:false,source_methodology_url:SOFR_METHODOLOGY,
      effective_date:null,reuse_terms:'https://www.newyorkfed.org/privacy/termsofuse',
      reference_rate_notice:'The SOFR Averages Data is subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible for publication of the SOFR Averages Data by zkasuran MetricWire, does not endorse any particular republication, and has no liability for your use.',
      provider_notice:'zkasuran MetricWire is not affiliated with the New York Fed. The New York Fed does not sanction, endorse, or recommend any products or services offered by zkasuran MetricWire.',
      content_note:'Miner-formatted excerpt of the original published observation; original value unchanged.'});
  }
  if (selected.key.startsWith('g19:')) {
    const key=selected.key.slice(4), o=parseG19(await source(G19),key);
    return response(o,selected,G19,'Board of Governors of the Federal Reserve System, G.19 Consumer Credit, Terms of Credit. Public domain; https://www.federalreserve.gov/disclaimer.htm',{
      observation_period:o.period,observation_frequency:o.frequency,loan_term_months:o.months,
      account_population:key==='card-all'?'all accounts':key==='card-interest'?'accounts assessed interest':null,
      rate_convention:key==='card-interest'?'Published annualized finance-charge/balance ratio for accounts assessed interest; not all-account stated APR or effective annual yield':'Published US Regulation Z APR; preserve the published value, not an effective annual yield or personalized lender quote',
      source_methodology:o.source_note,apr_jurisdiction:'US Regulation Z',
      compounding_conversion_applied:false,effective_date:null,
      source_methodology_url:'https://www.federalreserve.gov/releases/g19/about.htm',
      reuse_terms:'https://www.federalreserve.gov/disclaimer.htm'});
  }
  if (selected.key.startsWith('ca-')) {
    const o=parseBOC(await source(BOC,'json'),selected.key);
    return response(o,selected,BOC,'Bank of Canada; https://www.bankofcanada.ca/terms/. Source content available free of charge at bankofcanada.ca; original rate unchanged; no Bank endorsement.',{
      publication_date:null,series_id:o.series_id,observation_frequency:o.frequency,
      rate_convention:selected.key==='ca-prime'?'Weekly typical prime rate posted by Canadian chartered banks; not a personalized quote':selected.key==='ca-bank'?'Published central-bank one-day lending rate to financial institutions; not the overnight policy target or a retail APR':'Published overnight policy target; not bank lending rate',
      effective_date:null,effective_date_note:'Source supplies the observation date, not the date this rate last changed.',
      free_source_notice:'Bank of Canada data is available free of charge from https://www.bankofcanada.ca/',
      reuse_terms:'https://www.bankofcanada.ca/terms/' });
  }
  if (ECB[selected.key]) {
    let src=selected.key==='estr'?ESTR_PAGE:ECB_POLICY_PAGE,o;
    if(selected.key==='estr')o=parseESTRPage(await source(src));
    else {
      try {o=parseECBPolicyPage(await source(src),selected.key);}
      catch(e) {
        // Same official instrument, validated units and fresh observation; never
        // a different benchmark or a cached stale page substituted on failure.
        src=`https://data-api.ecb.europa.eu/service/data/${ECB[selected.key][0]}?format=csvdata&lastNObservations=3`;
        o=parseECB(await source(src,'csv'),selected.key);
      }
    }
    return response(o,selected,src,'European Central Bank (ECB). https://www.ecb.europa.eu/services/disclaimer/html/index.en.html. Information available free of charge from ecb.europa.eu; original published value unchanged.',{
      publication_date:null,series_id:o.series_id,effective_date:o.effective_date||null,
      rate_convention:o.effective_date?'Current policy rate in annual percent; observation_date is the effective-from date, not the source retrieval date':'Published annual percent reference rate; not a retail APR',
      free_source_notice:'ECB information is available free of charge from https://www.ecb.europa.eu/',
      reuse_terms:'https://www.ecb.europa.eu/services/disclaimer/html/index.en.html' });
  }
  if (selected.key==='boe') {
    const o=parseBOE(await source(BOE));
    return response(o,selected,BOE,'Bank of England Database. Contains public sector information licensed under the Open Government Licence v3.0; https://www.bankofengland.co.uk/legal.',{
      publication_date:null,last_changed_date:o.date,
      rate_convention:'Current official policy rate; observation_date is the date it last changed, not the retrieval date',
      reuse_terms:'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/' });
  }
  if (['prime','fedfunds','discount'].includes(selected.key)) {
    const o = parseFed(await source(FED), selected.key);
    return response(o, selected, FED, 'Board of Governors of the Federal Reserve System, H.15. Public domain; https://www.federalreserve.gov/disclaimer.htm', {
      rate_convention:'Published annual percent (per annum), not a retail APR',
      effective_date:null,effective_date_note:'Observation and release dates are not the date the benchmark last changed.',
      lending_rate_percent:selected.key==='prime'?o.rate:null });
  }
  if (/^pmms/.test(selected.key)) {
    const term = selected.key==='pmms30' ? 30 : 15;
    const o = parsePMMS(await source(RSS,'rss'), term);
    return response(o, selected, RSS, 'Freddie Mac News Releases. RSS republication permitted by https://www.freddiemac.com/terms (Use of Content — RSS Feeds).', {
      rate_convention:'Published weekly mortgage rate average, not a personalized quote',
      feed_title:o.title, feed_excerpt:o.excerpt, source_link:o.link });
  }
  if (selected.key==='sofr') {
    const d = await source(SOFR,'json');
    const row = d.refRates?.find(r => r.type==='SOFR');
    if (!row) throw new Error('sofr_not_found');
    validDate(row.effectiveDate,7);
    return response({rate:number(String(row.percentRate)),date:row.effectiveDate,name:'Secured Overnight Financing Rate (SOFR)'},
      selected, SOFR, `© ${row.effectiveDate.slice(0,4)} Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org. https://www.newyorkfed.org/privacy/termsofuse. Not endorsed by the New York Fed.`, {
        rate_convention:'Published overnight reference rate, annualized percent; not prime or mortgage APR',
         publication_date:null,effective_date:row.effectiveDate,
         reference_rate_notice:'The SOFR Data is subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible for publication of the SOFR Data by zkasuran MetricWire, does not endorse any particular republication, and has no liability for your use.',
         provider_notice:'zkasuran MetricWire is not affiliated with the New York Fed. The New York Fed does not sanction, endorse, or recommend any products or services offered by zkasuran MetricWire.',
        content_note:'Miner-formatted excerpt of the original published observation; original value unchanged.',
        reuse_terms:'New York Fed content retains the same permissions, conditions and restrictions: https://www.newyorkfed.org/privacy/termsofuse' });
  }
  const src=worldBankURL(selected),o=parseWorldBank(await source(src,'json'),selected),spec=WDI[o.series_id];
  const fields={country:o.country,country_code:selected.country,country_iso3:o.iso3,year:o.date,observation_date:o.date,
    observation_period:o.date,observation_frequency:'annual',publication_date:null,effective_date:null,
    source_last_update:o.source_last_update,series_id:o.series_id,indicator_kind:spec.kind,
    lending_rate_percent:o.series_id==='FR.INR.LEND'?o.rate:null,
    original_published_value:o.rate,original_published_unit:o.series_id==='FR.INR.LNDP'?'percentage points':'percent',
    rate_convention:spec.convention,original_publisher:'World Bank World Development Indicators',
    source_provider:'International Monetary Fund, International Financial Statistics; World Bank WDI',
     content_note:selected.year?'Original published value unchanged; exact requested annual observation, not a current-day or personalized offer.':'Original published value unchanged; latest nonempty annual observation, not the current year or a personalized offer.',
     ...(selected.year?{requested_year:selected.year,year_selection:'exact requested calendar year; no nearest-year substitution'}:{}),
    reuse_terms:'https://data.worldbank.org/summary-terms-of-use'};
  const attribution='World Bank World Development Indicators; International Monetary Fund (International Financial Statistics). CC BY 4.0 with World Bank additional terms; https://datacatalog.worldbank.org/public-licenses. Original value unchanged; no endorsement.';
  if(o.rate<0 || o.rate>100)return {...unavailable('published_rate_outside_canonical_range'),...fields,
    source:src,attribution,rate_name:o.name,
     summary:`${o.rate}${o.series_id==='FR.INR.LNDP'?' percentage points':'%'} — ${o.name}, ${selected.year?'requested':'latest available'} annual observation ${o.date}. This published value is outside the canonical rate_pct range [0,100]; it is retained as original_published_value, never clamped or replaced.`};
  const body=response(o,selected,src,attribution,fields);
   body.summary=`${o.rate}${o.series_id==='FR.INR.LNDP'?' percentage points':'%'} — ${o.name}, ${selected.year?'requested':'latest available'} annual observation ${o.date}. Source: World Bank WDI (${o.series_id}). ${spec.convention}.`;
  return body;
}
function requestedUnits(body,selected) {
  if(body.rate_pct==null)return body;
  const rate_bps=Number((body.rate_pct*100).toPrecision(15));
  const basis=/\b(?:in|as)\s+(?:basis points|bps)\b/i.test(selected.text);
  return {...body,rate_bps,requested_unit:basis?'basis points':'percent',
    ...(basis?{unit_conversion:'rate_bps = rate_pct * 100; canonical rate_pct remains percent',
      summary:`${rate_bps} basis points (${body.rate_pct}%) — ${body.summary}`}:{})};
}
export function applySpread(body, selected) {
  // A current daily observation is not a weekly/monthly period average.
  // Validate per request, so an ordinary cached result is never contaminated.
  const requestedPeriods=[...selected.text.matchAll(/\b(daily|weekly|monthly|quarterly|annual|yearly)\s+averages?\b/gi)]
    .map(m=>m[1].toLowerCase().replace('yearly','annual'));
  if (requestedPeriods.length) {
    const native=selected.key.startsWith('pmms')?'weekly':selected.key==='ca-prime'?'weekly':
      selected.key.startsWith('wb:') || selected.key.startsWith('wbi:')?'annual':selected.key.startsWith('g19:')?body.observation_frequency:null;
    if (requestedPeriods.some(period=>period!==native)) throw new Error('requested_period_average_not_supported');
  }
  if (/\b(?:effective date|last.changed|date.*changed)\b/i.test(selected.text)) {
    const date=body.effective_date || body.last_changed_date || null;
    body={...body,summary:body.summary+(date?` Effective/last-changed date: ${date}.`:` The last effective-change date is not supplied by this source; ${body.observation_date} is the observation date.`)};
  }
  if (!selected.spread) return requestedUnits(body,selected);
  const rate=Number((body.rate_pct+selected.spread).toFixed(8));
  if (rate<0 || rate>100) throw new Error('derived_rate_out_of_range');
  return requestedUnits({...body,rate_pct:rate,reference_rate_pct:body.rate_pct,
    requested_spread_percentage_points:selected.spread,
    calculation:'reference_rate_pct + requested_spread_percentage_points',
    rate_name:body.rate_name+' with explicitly requested spread',
    summary:`${rate}% — ${body.rate_name} ${selected.spread<0?'minus':'plus'} ${Math.abs(selected.spread)} percentage points; calculated from the published reference, not a personalized quote. Observation ${body.observation_date}.`,
    rate_convention:'Calculated annual percent: source reference rate plus explicit caller-supplied percentage-point spread; not a published or personalized lender quote',
    content_note:'Original reference rate retained; arithmetic transformation explicitly identified.'},selected);
}
export function unavailable(reason) {
   const explanations={
     unsupported_sonia_convention:'This route supplies the published overnight SONIA reference rate, not Bank Rate, Term SONIA, a policy target, a compounded index or an inferred period average.',
     specific_riksbank_instrument_required:'Specify one Riksbank policy, deposit, lending or liquidity-facility rate. These are distinct administered instruments.',
     riksbank_transformation_not_supported:'This route preserves the original Riksbank percentage. A requested spread is a processed statistic and is not presented as an original Riksbank rate.',
     selic_target_required:'Specify the Selic target rate; the policy target and realized overnight Selic are different instruments.',
     unsupported_selic_instrument:'This route publishes only the Copom Selic target in percent per annum; it does not substitute that target for realized overnight Selic, a period average or a retail APR.',
     worldbank_requested_year_unavailable:'World Bank WDI has no nonempty observation for the exact requested calendar year and indicator. No older, newer, or different rate is substituted.',
     worldbank_requested_year_mismatch:'The source did not return only the exact requested annual period. No different year is accepted.',
     single_worldbank_year_required:'Specify one calendar year for one annual observation; a multi-year range is not a single published rate.',
     specific_worldbank_year_required:'Specify the exact calendar year for a historical annual World Bank observation.',
     future_worldbank_year:'A future calendar year is not a published annual observation.',
     unsupported_worldbank_period:'This route supplies an annual calendar-year observation, not a daily as-of quote, quarter, relative period or date range.',
    consumer_nominal_conversion_not_published:'The published US consumer survey reports APR/finance rates, not a nominal compounded or simple-interest rate. No nominal/compounding conversion is inferred from APR.',
    benchmark_compounding_not_published:'The publisher supplies an annual reference percentage, not the requested compounding or day-count conversion. No lender accrual convention is inferred.',
    single_target_bound_required:'The federal funds target is a range. Specify its upper or lower bound for the canonical single published-rate field.',
    conflicting_fed_instruments:'The effective federal funds transaction rate and policy target bounds are different instruments. Request one at a time.',
    requested_period_average_not_supported:'The requested period average is not supplied by this source route. A current policy rate or latest daily observation is not substituted for a monthly, weekly or other period average.',
    unsupported_sofr_day_count_convention:'The published SOFR annualization and compounded averages use Actual/360. The requested different day-count convention is not published by this source; no conversion is inferred.',
    effective_annual_conversion_not_published:'The requested effective annual yield is not the published annualized rate. An explicit compounding and day-count convention would be required for a calculated conversion.',
    benchmark_is_not_consumer_apr:'The requested benchmark is not a published retail APR. APR and a benchmark interest rate have different cost and compounding conventions.',
    requested_term_not_in_licensed_rss:'The requested mortgage term is absent from the permitted Freddie Mac RSS excerpt; no other term is substituted.',
    specific_sofr_average_tenor_required:'Specify a published 30-, 90- or 180-calendar-day compounded SOFR average.',
    sofr_average_not_term_rate:'A backward-looking compounded SOFR average and forward-looking Term SOFR are different rates. Specify which published rate is requested.',
    conflicting_sofr_convention:'The selector mixes overnight or incompatible compounding conventions with a compounded SOFR average.',
    unsupported_sofr_compounding_convention:'The New York Fed SOFR averages are compounded, not simple or uncompounded averages.',
    credit_card_account_population_required:'Specify the published credit-card account population: all accounts or accounts assessed interest.',
    consumer_bank_population_required:'Specify the published commercial-bank survey population and loan term; a general personal-loan request does not identify a rate.',
    specific_canadian_instrument_required:'This route has no validated current Canadian deposit-rate source; the overnight target or Bank Rate is not substituted.',
     multiple_canadian_instruments:'Canadian Bank Rate, the overnight target and the deposit rate are different instruments. Request one at a time.',
     canadian_deposit_instrument_required:'Specify the Bank of Canada central-bank deposit rate, or an annual commercial-bank deposit indicator. A generic Canadian deposit rate does not identify a unique instrument.',
    source_http_403:'The public source declined this request. No blocked-source workaround or fabricated rate is used.'
  };
  return {intent:'LOAN_INTEREST_RATE_QUOTE_GENERAL',status:'unavailable',supported:false,rate_pct:null,
    unit:'percent',confidence:0,summary:explanations[reason] || `The requested published rate is unavailable: ${reason}.`,
    reason,as_of:new Date().toISOString(),version:VERSION};
}
export async function loanRequest(request) {
  try {
    if (request.method!=='GET') throw new Error('method_not_allowed');
    const url = new URL(request.url);
    if (request.url.length>4096 || [...url.searchParams].length>16) throw new Error('invalid_params');
    const selected = selectLoan(url);
    const ttl = selected.key.startsWith('wb:') || selected.key.startsWith('wbi:')?3600000:300000;
    const hit = memo.get(selected.key);
    if (hit && Date.now()-hit.at < ttl) return applySpread({...hit.body, cache_age_seconds:(Date.now()-hit.at)/1000},selected);
    if (pending.has(selected.key)) return applySpread(await pending.get(selected.key),selected);
    // Fresh and in-flight responses need the same cache metadata as warm hits.
    // The rate, source dates and as_of remain those of the fetched observation.
    const promise = read(selected).then(body => {
      const fresh = {...body, cache_age_seconds:0};
      memo.set(selected.key,{at:Date.now(),body:fresh});
      return fresh;
    });
    pending.set(selected.key,promise);
    try { return applySpread(await promise,selected); } finally { pending.delete(selected.key); }
  } catch (e) {
    return unavailable(/^[a-z_0-9]{1,80}$/.test(e.message)?e.message:'source_or_parse_error');
  }
}
