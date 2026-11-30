// Geographic metadata only: Wikidata Q8652 P625/P17 (CC0), independently
// checked against NWS /points/25.7742,-80.1936 relativeLocation and timeZone.
// No weather values are embedded. Coordinates are a city reference point.
const MIAMI={name:'Miami',country:'United States',lat:25.7742,lon:-80.1936,qid:'Q8652',
  timezone:'America/New_York',coordinate_source:'https://www.wikidata.org/wiki/Q8652',
  timezone_source:'https://api.weather.gov/points/25.7742,-80.1936'};
// Wikidata Q60 P625/P17 (CC0), fetched in this generation, independently
// checked with NWS /points/40.7128,-74.0061 relativeLocation and timeZone.
const NEW_YORK={name:'New York City',country:'United States',lat:40.7128,lon:-74.0061,qid:'Q60',
  timezone:'America/New_York',coordinate_source:'https://www.wikidata.org/wiki/Q60',
  timezone_source:'https://api.weather.gov/points/40.7128,-74.0061'};
export const US_PLACES={'miami, fl':MIAMI,'miami, florida':MIAMI,
  'new york':NEW_YORK,'new york city':NEW_YORK,'new york, ny':NEW_YORK};
