// Exact quotations from fetched EPA/AirNow publications; no generated advice.
// The category is conditional on the existing source-backed particulate index.
import previous from './defra-entry.mjs';

export const BASICS='https://www.airnow.gov/aqi/aqi-basics/';
export const PARTICLE_GUIDE='https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf';
export const HEALTH=Object.freeze({
  Good:{meaning:'Air quality is satisfactory, and air pollution poses little or no risk.',activity:'It’s a great day to be active outside.'},
  Moderate:{meaning:'Air quality is acceptable. However, there may be a risk for some people, particularly those who are unusually sensitive to air pollution.',activity:'Unusually sensitive people: Consider making outdoor activities shorter and less intense. Go inside if you have symptoms such as coughing or shortness of breath.'},
  'Unhealthy for Sensitive Groups':{meaning:'Members of sensitive groups may experience health effects. The general public is less likely to be affected.',activity:'Sensitive groups: Make outdoor activities shorter and less intense. It’s OK to be active outdoors but take more breaks. Watch for symptoms such as coughing or shortness of breath.'},
  Unhealthy:{meaning:'Some members of the general public may experience health effects; members of sensitive groups may experience more serious health effects.',activity:'Sensitive groups: Consider rescheduling or moving all activities inside. Go inside if you have symptoms. … Everyone else: Keep outdoor activities shorter and less intense. Go inside if you have symptoms.'},
  'Very Unhealthy':{meaning:'Health alert: The risk of health effects is increased for everyone.',activity:'Sensitive groups: Avoid all physical activity outdoors. Reschedule to a time when air quality is better or move activities indoors. … Everyone else: Limit outdoor physical activity. Go indoors if you have symptoms.'},
  Hazardous:{meaning:'Health warning of emergency conditions: everyone is more likely to be affected.',activity:'Sensitive groups: Stay indoors and keep activity levels light. Follow tips for keeping particle levels low indoors. … Everyone: Avoid all physical activity outdoors.'}
});
const SENSITIVE='People with heart or lung disease; older adults; and children, including teenagers. In addition, some minority groups, people with lower incomes, and outdoor workers may experience higher exposure that can worsen underlying health conditions.';
const INDOORS='If you don’t have an air conditioner, staying indoors with the windows closed may be dangerous in extremely hot weather. If you are hot, go someplace with air conditioning or check with your local government to find out if cooling centers are available in your community.';
export function requested(request) {
  const q=new URL(request.url).searchParams;
  const text=['question','query','q','city'].map(k=>q.get(k)||'').join(' ');
  if(/\b(?:do\s+not|don’t|don't|without)\s+(?:include\s+)?health\s+(?:guidance|advice|precautions)\b/i.test(text))return false;
  return /\b(?:health\s+(?:guidance|advice|precautions)|(?:activity|exercise)\s+(?:guidance|advice|recommendations)|health_guidance(?:_summary)?)\b/i.test(text);
}
export function attachHealth(body,request) {
  // The requested native PSI stays primary; US AQI category guidance is not a
  // Singapore PSI health advisory, even when a separate derived AQI is present.
  if(body.requested_index==='Singapore PSI')return body;
  if(!requested(request)||body.status!=='estimate'||!Number.isFinite(body.aqi)||body.aqi<0||!HEALTH[body.category])return body;
  const row=HEALTH[body.category];
  const scope='EPA category guidance is conditional on this unvalidated particulate-only estimate. It does not establish overall air safety or account for ozone or other gases; it is not a local official advisory.';
  const health_guidance={category:body.category,category_meaning_quote:row.meaning,particle_activity_quote:row.activity,
    sensitive_groups_quote:body.aqi>100?SENSITIVE:null,indoor_heat_caution_quote:body.aqi>150?INDOORS:null,
    source_urls:[BASICS,PARTICLE_GUIDE],source:'U.S. Environmental Protection Agency / AirNow, AQI Basics and EPA-403/B-26-003 (May 2026), Tables 4 and 5',
    quotation_note:'Whitespace and apostrophes normalized; ellipses mark omitted specialist guidance; see the source for the complete table.',
    license:'U.S. federal government work, public domain; EPA attribution retained',scope};
  const guidance=`EPA ${body.category} guidance, conditional on this particulate-only estimate: “${row.meaning}” Particle activity guidance: “${row.activity}” This is not an overall air-safety finding or local official advisory. Sources: ${BASICS} and ${PARTICLE_GUIDE}.`;
  // Keep the requested guidance beside the AQI in bounded consumer windows,
  // while retaining the complete existing observation/source summary verbatim.
  const particulate=body.particulate_summary||body.summary;
  const tail=body.summary.startsWith(particulate)?body.summary.slice(particulate.length):'';
  const summary=particulate+' '+guidance+tail;
  return {...body,summary,readings:summary,health_guidance_summary:guidance,health_guidance};
}
export default {
  async fetch(request,env,ctx) {
    const answer=await previous.fetch(request,env,ctx);
    if(request.method!=='GET'||!/^\/aqi(?:\/|$)/.test(new URL(request.url).pathname)||answer.status!==200||!requested(request))return answer;
    const original=await answer.clone().json(),updated=attachHealth(original,request);
    return updated===original?answer:new Response(JSON.stringify(updated),{status:answer.status,headers:answer.headers});
  }
};
