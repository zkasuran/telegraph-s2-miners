// Wrap the freshly downloaded shared worker; other miners keep their current implementation.
import baseline from "./baseline-worker.mjs";
import {cloudUsage} from "./cloud.mjs";
import {verifySensor} from "./nws-record.mjs";
import {verifyDatacenter} from "./telemetry.mjs";
import {assessSuppliedSensor} from "./sensor-prose.mjs";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rawPath = url.pathname.replace(/\/+$/, "") || "/";
    // The archive descriptor uses /archive. Keep the same historical-only
    // validation and source fields rather than routing it to legacy assessment.
    const path = rawPath === "/archive" ? "/datacenter-telemetry-archive" : rawPath;
    if (path === "/datacenter-telemetry-verify" || path === "/datacenter-telemetry-archive") {
      if (request.method !== "GET") return new Response("GET required", {status: 405, headers: {Allow: "GET"}});
      if (path === "/datacenter-telemetry-archive") {
        const facility = url.searchParams.get("facility")?.trim();
        if (!facility) return Response.json({error: "facility_required", summary: "Supply an explicit historical device/source/table/fan-duty identifier."}, {status: 400});
        if (new TextEncoder().encode(facility).length > 256) return Response.json({error: "facility_too_long", summary: "facility exceeds the 256-byte canonical limit."}, {status: 400});
        let body = verifyDatacenter(url.searchParams, facility);
        if (!body || body.verification_status !== "historical_source") {
          body = {intent: "DATACENTER_TELEMETRY_VERIFY_GENERAL", facility, ok: false,
            verdict: "Insufficient information", verification_status: "unavailable",
            summary: body?.verification_status === "ambiguous_or_unsupported_source" ? body.summary : "Insufficient information. This endpoint reports only explicitly identified published historical Empa or AAU electrical measurements, not request-only readings or live facility power.",
            model_used: false, source: "no unambiguous archived measurement", as_of: new Date().toISOString()};
        }
        return Response.json(body, {headers: {"Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "X-Telewire-DC-Version": "3.1"}});
      }
      const response = await baseline.fetch(request, env, ctx);
      const headers = new Headers(response.headers);
      headers.set("X-Telewire-DC-Version", "5.3");
      return new Response(response.body, {status: response.status, headers});
    }
    if (path === "/cloud-resource-usage") {
      if (request.method !== "GET") return new Response("GET required", {status: 405, headers: {Allow: "GET"}});
      return Response.json(await cloudUsage(url.searchParams), {headers: {
        "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*",
        "X-Telewire-Cloud-Version": "28.0"
      }});
    }
    if (path === "/sensor-telemetry-verify") {
      if (request.method !== "GET") return new Response("GET required", {status: 405, headers: {Allow: "GET"}});
      const body = assessSuppliedSensor(url.searchParams) || await verifySensor(url.searchParams);
      return Response.json(body, {headers: {
        "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*",
          "X-Telewire-Sensor-Version": "40.0"
      }});
    }
    if (path === "/") {
      const response = await baseline.fetch(request, env, ctx);
      const body = await response.json();
      body.intents.SENSOR_TELEMETRY_VERIFY = "/sensor-telemetry-verify?sensor=Sensor.Community%20sensor%20141&metric=temperature";
      body.sensor_adapter = {
        version: "4.1", sources: ["https://data.sensor.community/airrohr/v1/sensor/{API_ID}/", "https://www.ndbc.noaa.gov/data/realtime2/{STATION_ID}.txt", "https://api.weather.gov/stations/{STATION_ID}/observations/latest", "https://waterservices.usgs.gov/nwis/iv/?format=json&sites={SITE_ID}&parameterCd=00060,00065&siteStatus=all", "https://aviationweather.gov/api/data/metar?ids={STATION_ID}&format=json&hours=3"],
        metrics: ["temperature", "humidity", "pressure", "PM10", "PM2.5", "air temperature", "sea temperature", "wind speed", "wind gust", "wave height", "dew point", "wind direction", "dominant wave period", "average wave period", "wave direction", "barometric pressure", "sea level pressure", "visibility", "streamflow", "gage height method {METHOD_ID}"],
        units: ["°C", "°F", "K", "%", "Pa", "hPa", "kPa", "µg/m³", "m/s", "km/h", "m", "ft", "ft³/s", "s", "degrees", "degrees true"], default_max_age_s: {sensor_community: 600, ndbc: 7200, nws: 7200, usgs: 7200},
        status: "Numeric publisher readings; not an independent calibration assessment",
        licence: "Sensor.Community DbCL 1.0 / ODbL 1.0; NOAA/NWS and USGS federal public-domain terms", model_used: false
      };
      body.datacenter_archive = {
        version: "3.1", endpoint: "/datacenter-telemetry-archive?facility=<explicit historical identifier>",
        sources: ["https://zenodo.org/records/11372221", "https://zenodo.org/records/21262042"], tables: [1, 5], power_unit: "kW",
        scope: "Historical Empa single-server experiments and timestamped AAU electrical channels; not live telemetry",
        license: "CC-BY-4.0", model_used: false
      };
      body.datacenter_archive.aau_periods = ["idle period 1", "25 percent load period", "50 percent load period", "75 percent load period"];
      body.datacenter_archive.aau_file_selection = "The exact publisher AAU_temperature_and_power_use_* CSV filename may replace its supported phase name. The explicit Zenodo source, channel selection and unique source timestamp are still required. A filename is not a current-facility reading.";
      body.datacenter_archive.aau_channels = "Explicit power channel 1, 2 or 3, or exact source CSV header Power Ch 1 (W), Power Ch 2 (W) or Power Ch 3 (W); simultaneous channel sums require power channels 1+2, 1+3, 2+3 or 1+2+3.";
      body.datacenter_archive.aau_timestamp_selection = "Exact unique source timestamp or latest archived sample; never current telemetry. Duplicate source timestamps abstain.";
      body.datacenter_archive.empa_fan_duty_selection = "Explicit source and Table 1 or 5 required; FDC N%, FDC N %, fan duty cycle N %, or publisher header FDC (%) N select the same measured row. Unpublished values are refused.";
      body.datacenter_archive.read_request_scope = "Read, Report or Show (the) (historical) measured power (draw) for/of a complete supported archive selector; What is the ... is also supported. Optional terminal in kW retains its existing case-insensitive spelling. Power-only reads also accept W, MW or watt/kilowatt/megawatt words, returning requested_power separately while power_kw remains canonical kW. Exact published watts or explicitly selected simultaneous-channel sum is converted without dropping finite source decimals. Source, condition, channels and unique timestamp remain mandatory and anchored; unsupported units or extra claims are refused.";
      body.datacenter_archive.temperature_read_scope = "Read, Report or Show (the) (historical) measured CPU-0/CPU-1 temperature for/of a complete Empa Table 1 selector, or CPU temperature for/of a complete Table 5 selector. What is the ... is also supported; optional terminal in C, °C or degrees Celsius. The requested measured CPU column is temperature_c with temperature_scope and source-column provenance. Measured server power remains power_kw. Full source/table/fan-duty identity required; extra claims, unsupported units and different CPU identities abstain. Historical time-averaged data, never an inlet temperature, CPU aggregate, collection time, pass/fail limit or live reading.";
      body.datacenter_archive.joint_read_scope = "Read/Report/Show historical measured power [in W/kW/MW] and CPU-0/CPU-1/CPU temperature [in Celsius/Fahrenheit/kelvin] for one complete Empa source/table/fan-duty selector. Two or three distinct measured columns; Table 1 requires CPU-0/CPU-1, Table 5 CPU. Original power_kw stays kW and temperature_c/temperatures_c stay Celsius. requested_readings retains requested units and source columns, including the finite source decimal when MW needs more than six places. Multiple CPU scopes never collapse into a scalar. Direct CPU reads also accept a terminal in Fahrenheit or kelvin, returning requested_temperature separately. Conversions use exact arithmetic before numeric presentation. No extra claims, model columns, CPU aggregate, operating limit, collection time or live reading is inferred.";
      body.datacenter_assessment = {version: "5.3", model_used: false,
        scope: "Explicit supplied readings and expected bounds, arithmetic only; no assumed ASHRAE, PUE or safety thresholds and no independent measurement verification.",
        transport: "facility or question/query/text/data/readings containing a complete JSON {facility,readings:[{metric,value,unit,expected:{min,max,unit,max_unit,min_inclusive,max_inclusive}}]}; or '<device>; measured <metric> <value> <unit>; expected <metric> range <min> to <max> <unit>'. A device colon before a complete named reading is also supported. Complete semicolon/newline clauses and commas before named metric/value readings are supported, including inline ', expected range ...' or '(expected ...)', and explicit maximum/minimum/at most/at least/below/above limits. Units W/kW/MW or watt/kilowatt/megawatt (singular/plural), temperature °C/°F/K or (degree/degrees) Celsius/Fahrenheit/kelvin, percent or ratio as appropriate; original units retained and no clauses ignored.",
        canonical_fields: "Supplied power becomes power_kw; exactly one scoped temperature becomes temperature_c with temperature_scope; several temperature scopes remain in temperatures_c, never collapsed into an inlet reading. Explicit PUE becomes pue within its canonical range. No observation timestamp or missing reading is fabricated.",
        metrics: ["power", "inlet temperature", "exhaust temperature", "CPU temperature", "CPU-0 temperature", "CPU-1 temperature", "humidity", "PUE", "UPS charge", "rack load"],
        precision: "Exact decimal/rational comparisons; output numbers rounded to six decimal places only after assessment. Explicit exclusive bounds honored.",
        missing_bounds: "Complete supplied readings without expected bounds are still reported arithmetically. A missing bound is Insufficient information, never Within range; any explicit violation still decides Out of range, with missing metrics identified. No safety threshold or observation time is inferred."};
      body.datacenter_assessment.source_comparison = "Compare submitted power <decimal> <W/kW/MW or watt/kilowatt/megawatt> with <complete Empa or AAU historical selector>. Exact decimal equality with the actual published single-server/channel value; Matches source or Source mismatch, preserving source power, original timestamp/scope and attribution. Submitted power and exact signed difference are separate fields. No tolerance, calibration assurance, operating limit or live-facility value is inferred. Unpublished conditions, ambiguous timestamps and conflicting aliases abstain.";
      body.datacenter_assessment.explicit_source_tolerance = "An optional terminal within <nonnegative decimal> <W/kW/MW, watt/kilowatt/megawatt, percent or %> on a complete source power comparison supplies an inclusive caller-selected absolute deviation limit. Percentages use the published source power as denominator and require a nonzero reference. Exact rational comparison occurs before numeric display. Within tolerance/Outside tolerance and within_tolerance remain separate from matches_source exact equality; original measured power_kw, source scope and exact signed difference are retained. No default tolerance, measurement uncertainty, calibration assurance, safety limit or live value is inferred.";
      body.datacenter_assessment.interval_notation = "Supplied readings accept explicit expected/allowed intervals [min,max], (min,max], [min,max) and (min,max), with a shared trailing unit or individual bound units. Square brackets include the endpoint; parentheses exclude it. Inclusive Unicode ≤/≥ limits have the same semantics as ASCII <=/>=. Bounds are converted and compared exactly before numeric display; empty/reversed intervals, conflicting units and extra claims abstain. This is caller-supplied arithmetic assessment, not instrument calibration or a published safety envelope.";
      body.datacenter_assessment.temperature_source_comparison = "Compare submitted <CPU-0/CPU-1 for Table 1, CPU for Table 5> temperature <decimal> <C/°C/F/°F/K or Celsius/Fahrenheit/kelvin words> with <complete Empa historical selector>. Exact comparison with the corresponding published measured CPU column, preserving source temperature/power and attribution. Submitted temperature, original scope/unit and exact signed Celsius difference are separate fields. No CPU identity substitution, inlet value, tolerance, calibration assurance, safety limit or observation timestamp is inferred.";
      body.datacenter_assessment.cpu_channel_scope = "Supplied CPU-0 temperature and CPU-1 temperature are separate named metrics in prose and JSON assessments, each with its own explicit expected range. A single temperature retains temperature_c and temperature_scope; multiple channels remain separate in checks and temperatures_c, without an inferred aggregate or inlet reading. A bound naming another CPU channel is rejected. Missing bounds never imply a pass.";
      body.datacenter_assessment.joint_source_comparison = "Compare submitted <power value unit> and <CPU-0/CPU-1/CPU temperature value unit> [and <distinct CPU temperature value unit>] with <complete historical source selector>. Two or three distinct operands, all compared exactly to the same measured source row. Every source check retains its submitted/source value, original submitted unit, exact signed difference and CPU column. Matches source only when every operand matches; any mismatch decides Source mismatch. Invalid operands, units, CPU identities, repeated metrics, conflicting aliases or unsupported sources are refused without partial verification. Multiple requested CPU scopes remain separate; no aggregate temperature, safety threshold, calibration assurance or live reading is inferred.";
      body.sensor_adapter.sources.push("https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?station={STATION_ID}&product={PRODUCT}&date=latest&units={UNITS}&time_zone=gmt&format=json");
      body.sensor_adapter.metrics.push("water level {DATUM}", "water temperature");
      body.sensor_adapter.units.push("knots", "mph");
      body.sensor_adapter.default_max_age_s.coops = 1800;
      body.sensor_adapter.sources[3] = "https://waterservices.usgs.gov/nwis/iv/?format=json&sites={SITE_ID}&parameterCd=00010,00060,00065,00095,00300,00400,63680&siteStatus=all";
      body.sensor_adapter.metrics.push("specific conductance", "dissolved oxygen", "pH", "turbidity");
      body.sensor_adapter.units.push("m³/s", "µS/cm at 25 °C", "mg/L", "standard units", "FNU");
        body.sensor_adapter.version = "40.0";
      body.sensor_assessment = {version: "40.0", model_used: false,
        scope: "Arithmetic assessment of supplied metric readings and explicit bounds. No operating range, calibration, safety threshold or observation time is invented.",
        transport: "One question/query/text/data/readings JSON {sensor,readings:[{metric,value,unit,expected:{min,max,unit,max_unit,min_inclusive,max_inclusive}}]}; or '<sensor>; measured temperature <value> °C; expected temperature range <min> to <max> °C'. Complete semicolon/newline clauses, a device colon or comma before a complete named reading, commas before further named readings, inline ranges and explicit one-sided bounds supported. Celsius, Fahrenheit and kelvin word aliases normalize only in numeric quantity positions; all clauses and exact supplied values/bounds are preserved.",
        metrics: ["temperature", "pressure", "vibration", "voltage", "current", "flow", "level", "humidity", "gas concentration", "position", "power"],
        verdict: "Exact decimal/rational comparison before numeric presentation. Missing bounds prevent Within range; explicit violations still decide Out of range. Single readings retain native value/unit; multiple readings are separate checks, never a fabricated aggregate."};
      body.sensor_adapter.rounding_scope = "Explicit quantity suffix rounded to N decimal places (0 to 6), in canonical or complete Read transports. Round the original fetched publisher decimal and exact conversion once, nearest ties to even; retain original raw value, time, unit, source and QC. Identified USGS ComCat estimates retain their catalog verification status, magnitude scale, origin and revision time; depth km-to-m conversion uses the exact factor 1000. Output formatting is not measurement accuracy or a device heartbeat.";
      body.sensor_assessment.observed_at = "Each supplied JSON reading may include an explicit RFC3339 observed_at with a known UTC offset, valid calendar date and non-leap second; original spelling and up to nine fractional digits are retained. Single readings expose observed_at; multiple readings retain separate check timestamps and never infer a shared time. Missing times remain absent. Times are request-supplied, not authenticated observations or proof of freshness; as_of remains response generation time.";
      body.sensor_assessment.prose_observed_at = "A complete supplied-reading prose clause may place at <RFC3339> or observed at <RFC3339> immediately after the numeric value and unit, before an optional complete expected/allowed bound. The same strict calendar/known-offset and exact nanosecond series checks as JSON apply. Timestamp spelling stays attached to its reading; device-label dates are not observation times. All trailing claims are consumed or refused. Request-supplied time is not independent authentication, calibration assurance or proof of freshness.";
      body.sensor_assessment.time_series = "A repeated metric is accepted only when every sample has an explicit strictly increasing observation time, compared as exact instants through nanoseconds across UTC offsets. Original order, value, unit, timestamp and each sample's bounds are retained. Equal-time duplicates, mixed timed/untimed repeats and out-of-order samples are rejected. observation_series reports counts and exact unchanged-values status; unchanged readings do not imply a stuck sensor. No aggregate numeric value, shared observation time, missing threshold or fault label is inferred.";
      body.sensor_assessment.interval_notation = "Supplied-reading prose accepts expected/allowed intervals [min,max], (min,max], [min,max) and (min,max), with a shared trailing unit or independently stated bound units. Square brackets include an endpoint and parentheses exclude it. Unicode ≤/≥ are inclusive ASCII <=/>= aliases. All bounds are compared exactly before display; an excluded equal boundary is explicitly identified. Empty or reversed intervals, conflicting unit declarations and extra claims are refused. Caller-selected bounds are not inferred safety limits or calibration verification.";
      body.sensor_adapter.usgs_native_suffix_scope = "USGS exact native-unit suffixes accept the same declared units as in clauses. Entire quantities, explicit device identities and optional method IDs are retained; no new value conversion or conductance compensation.";
      body.sensor_adapter.native_suffix_scope = "NWS humidity percent/% and wind direction degrees honor explicit units in canonical and Read <quantity> from <source> requests. Unsupported units are refused, never silently replaced with native units.";
      body.sensor_adapter.metrics.push("precipitation last hour", "precipitationLastHour");
      body.sensor_adapter.units.push("mm", "in");
      body.sensor_adapter.precipitation_scope = "Newest available NWS publisher hourly report from the station observation collection; precipitation depth in mm, m or inches. Hour ends at the original observation timestamp, not necessarily now; QC retained. No rain rate, locally calculated accumulation or missing-as-zero substitution.";
      body.sensor_adapter.metrics.push("wind chill", "windChill");
      body.sensor_adapter.wind_chill_scope = "NWS publisher-calculated wind-chill index in °C, °F or K; not measured air temperature. Missing values remain missing; no index is calculated by the miner.";
      body.sensor_adapter.metrics.push("heat index", "heatIndex");
      body.sensor_adapter.heat_index_scope = "NWS publisher-calculated heat index in °C, °F or K, at the original publisher observation timestamp; not measured air temperature. Supported for current, bounded-window and exact-record requests. Missing or rejected values remain unavailable; no index is calculated by the miner and no METAR fallback is substituted.";
      body.sensor_adapter.units.push("km", "mi");
      body.sensor_adapter.visibility_units = "NWS publisher visibility in m, ft, km or international statute mi (1609.344 m); not nautical miles.";
      body.sensor_adapter.metrics.push("PM1", "PM1.0", "PM4", "PM4.0");
      body.sensor_adapter.particulate_fraction_scope = "PM1/P0 and PM4/P4 mass concentration require publisher-declared SPS30 identity; no count-to-mass or fraction substitution.";
      body.sensor_adapter.explicit_units = "Supported native units and arithmetic wind/length conversions; no station-to-sea-level pressure substitution.";
      body.sensor_adapter.publisher_average_windows_seconds = [300, 3600, 86400];
      body.sensor_adapter.publisher_average_scope = "Explicit Sensor.Community sensor and window required; source record timestamp is not an instantaneous observation or an established interval boundary.";
      body.sensor_adapter.sources.push("https://data.sensor.community/static/v2/data.temp.min.json", "https://data.sensor.community/static/v2/data.dust.min.json", "https://data.sensor.community/static/v2/data.1h.json", "https://data.sensor.community/static/v2/data.24h.json");
      body.sensor_adapter.sources.push("https://api.opensensemap.org/boxes/{BOX_ID}");
      body.sensor_adapter.default_max_age_s.opensensemap = 600;
      body.sensor_adapter.opensensemap_scope = "Explicit box ID with a unique publisher channel title or supported alias, or explicit box and sensor IDs; exact publisher title or supported alias, optionally in the exact native declared unit or an allowed arithmetic conversion; original lastMeasurement.createdAt. PDDL 1.0 sensor data. Not calibration or aggregation.";
      body.sensor_adapter.sources.push("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventid={EVENT_ID}");
      body.sensor_adapter.metrics.push("earthquake magnitude (publisher scale)", "earthquake depth in km or m", "earthquake latitude", "earthquake longitude");
      body.sensor_adapter.earthquake_scope = "Explicit USGS earthquake event ID; preferred catalog estimates and original event origin/revision timestamps. Historical events are identified, not current device heartbeats. No magnitude-scale substitution or calibration assurance.";
      body.sensor_adapter.earthquake_alias_scope = "A fetched USGS Feature may resolve an exact requested event ID through its publisher-associated ids list. Preserve requested and preferred IDs, original catalog scale, values and timestamps; no fuzzy identity match.";
       body.sensor_adapter.nws_temporal_scope = "Explicit NWS observation-collection URL with both start and end, past window at most 24 hours and limit 1 to 30. Newest returned original observation only, with original timestamp, station, unit and QC. Publisher precipitationLastHour is the preceding-hour accumulation ending at the selected observation timestamp, not accumulation over the requested window; its hour may extend before window_start. Never current telemetry or an old numeric replacement for a missing newest quantity. Optional max_age_s is enforced; no locally calculated aggregate or historical METAR fallback.";
      body.sensor_adapter.nws_record_scope = "Exact HTTPS NWS /stations/{stationId}/observations/{time} resource. The fetched resource identities, station and original timestamp must match the request; native values, QC and arithmetic units are retained. No current/latest, older-value or METAR fallback. Optional max_age_s is enforced; requested historical time is not a fresh heartbeat.";
      return Response.json(body, {headers: {"Cache-Control": "no-store"}});
    }
    return baseline.fetch(request, env, ctx);
  }
};
