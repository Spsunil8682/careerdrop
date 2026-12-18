// CareerDrop's draft-only MCP adapter. No credentials are stored here.
// Authentication: OAuth 2.1 (MCP authorization spec) or a static API key. Either way the caller's
// Bearer token is forwarded to the REST API, which validates it and its scopes on every call.
// Override only for local testing (CAREERDROP_API_BASE=http://localhost:3000/api/v1).
const BASE = process.env.CAREERDROP_API_BASE || 'https://careerdrop.netlify.app/api/v1';
export const config = { path: '/api/v1/mcp' };
const JOB = {"type":"object","properties":{"title":{"type":"string","minLength":3,"maxLength":160},"company":{"type":"object","properties":{"name":{"type":"string","minLength":2,"maxLength":120},"websiteUrl":{"type":"string"},"logoUrl":{"type":"string"}},"required":["name"],"additionalProperties":false},"categorySlug":{"anyOf":[{"type":"string","minLength":1,"maxLength":80,"pattern":"^[a-z0-9]+(?:-[a-z0-9]+)*$"}]},"description":{"type":"string","maxLength":20000},"responsibilities":{"maxItems":30,"type":"array","items":{"type":"string","minLength":1,"maxLength":500}},"qualifications":{"maxItems":30,"type":"array","items":{"type":"string","minLength":1,"maxLength":500}},"skills":{"maxItems":30,"type":"array","items":{"type":"string","minLength":1,"maxLength":50}},"applicationInstructions":{"anyOf":[{"type":"string","maxLength":2000}]},"experienceMin":{"anyOf":[{"type":"integer","minimum":0,"maximum":40}]},"experienceMax":{"anyOf":[{"type":"integer","minimum":0,"maximum":40}]},"salaryMin":{"anyOf":[{"type":"integer","minimum":0,"maximum":1000000000}]},"salaryMax":{"anyOf":[{"type":"integer","minimum":0,"maximum":1000000000}]},"salaryCurrency":{"anyOf":[{"type":"string","pattern":"^[A-Za-z]{3}$"}]},"salaryPeriod":{"anyOf":[{"type":"string","enum":["HOUR","DAY","MONTH","YEAR"]}]},"location":{"anyOf":[{"type":"string","maxLength":160}]},"city":{"anyOf":[{"type":"string","maxLength":80}]},"state":{"anyOf":[{"type":"string","maxLength":80}]},"country":{"anyOf":[{"type":"string","pattern":"^[A-Za-z]{2}$"}]},"workMode":{"type":"string","enum":["ONSITE","HYBRID","REMOTE"]},"employmentType":{"type":"string","enum":["FULL_TIME","PART_TIME","CONTRACT","INTERNSHIP"]},"sourceSlug":{"anyOf":[{"type":"string","minLength":1,"maxLength":80,"pattern":"^[a-z0-9]+(?:-[a-z0-9]+)*$"}]},"sourceUrl":{"type":"string"},"originalPostedAt":{"anyOf":[{"anyOf":[{"type":"string","format":"date-time","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d)))$"},{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}]}]},"expiresAt":{"anyOf":[{"anyOf":[{"type":"string","format":"date-time","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d)))$"},{"type":"string","format":"date","pattern":"^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"}]}]},"applicationMethods":{"maxItems":6,"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"EXTERNAL_LINK"},"url":{"type":"string"},"label":{"anyOf":[{"type":"string","maxLength":40}]}},"required":["type","url"],"additionalProperties":false},{"type":"object","properties":{"type":{"type":"string","const":"EMAIL"},"email":{"type":"string","maxLength":254},"publicContactVerified":{"type":"boolean","const":true}},"required":["type","email","publicContactVerified"],"additionalProperties":false},{"type":"object","properties":{"type":{"type":"string","const":"PHONE"},"phone":{"type":"string"},"whatsappAuthorized":{"type":"boolean"},"publicContactVerified":{"type":"boolean","const":true}},"required":["type","phone","publicContactVerified"],"additionalProperties":false}]}},"isFeatured":{"type":"boolean"},"seoTitle":{"anyOf":[{"type":"string","maxLength":70}]},"seoDescription":{"anyOf":[{"type":"string","maxLength":160}]}},"required":["title","company","workMode","employmentType"],"additionalProperties":false};
const DUP = {"type":"object","properties":{"title":{"type":"string","minLength":3,"maxLength":160},"company":{"type":"object","properties":{"name":{"type":"string","minLength":2,"maxLength":120}},"required":["name"],"additionalProperties":false},"city":{"anyOf":[{"type":"string","maxLength":80}]},"workMode":{"type":"string","enum":["ONSITE","HYBRID","REMOTE"]},"sourceUrl":{"anyOf":[{"type":"string","maxLength":2000}]}},"required":["title","company","workMode"],"additionalProperties":false};

const empty = {type:'object',properties:{},additionalProperties:false};
const CREATE = {type:'object',additionalProperties:false,required:['job','confirmed','idempotencyKey'],properties:{
  job: JOB,
  confirmed:{type:'boolean',const:true,description:'True only after the owner explicitly approves the exact reviewed draft.'},
  confirmedPossibleMatchIds:{type:'array',maxItems:100,items:{type:'string',minLength:1},description:'Exact IDs of possible matches displayed and explicitly determined by the owner to be different jobs.'},
  idempotencyKey:{type:'string',minLength:8,maxLength:128,pattern:'^[A-Za-z0-9_.:-]+$',description:'Unique to this confirmed payload; reuse only for the same payload.'}
}};
const INTERVIEW = {
  type:'object', additionalProperties:false, required:['companyName','role','total','confirmed','idempotencyKey'],
  properties:{
    companyName:{type:'string',minLength:1,maxLength:120}, role:{type:'string',minLength:1,maxLength:120},
    total:{type:'integer',minimum:1,maximum:50,description:'Total interview rounds, including those not described.'},
    rounds:{type:'array',maxItems:50,items:{type:'object',additionalProperties:false,properties:{
      name:{type:'string',maxLength:100},experience:{type:'string',maxLength:6000}
    }}},
    result:{type:'string',maxLength:120},anonymous:{type:'boolean',default:true},
    author:{type:'string',maxLength:80},linkedin:{type:'string',maxLength:300},
    confirmed:{type:'boolean',const:true},idempotencyKey:CREATE.properties.idempotencyKey
  }
};
const TOOLS = [
  {name:'getMeta',description:'Call FIRST to read actual allowed category and source slugs. Combine with the documented JobInput schema.',inputSchema:empty,annotations:{readOnlyHint:true,openWorldHint:true}},
  {name:'checkDuplicate',description:'Read-only duplicate check. Exact matches block creation. Possible matches require explicit owner resolution.',inputSchema:DUP,annotations:{readOnlyHint:true,openWorldHint:true}},
  {name:'createDraft',description:'Create an unpublished job only after the owner approves the current preview. Action is always draft. Rechecks live metadata and duplicates before saving.',inputSchema:CREATE,annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true}},
  {name:'submitInterview',description:'Submit a CareerDrop interview experience for admin review only. Preview the exact content and obtain explicit confirmation first. Use only supplied facts. Default to anonymous and omit personal details unless attribution is requested. Never publishes.',inputSchema:INTERVIEW,annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true}}
];
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
// Validator deliberately supports the exact JSON Schema keywords in the supplied schemas.
function valid(s, x) {
  if (!s) return true;
  if ('const' in s && x !== s.const) return false;
  if (s.enum && !s.enum.includes(x)) return false;
  if (s.anyOf && !s.anyOf.some(a=>valid(a,x))) return false;
  if (s.oneOf && s.oneOf.filter(a=>valid(a,x)).length!==1) return false;
  if (s.type==='object') {
    if (!isObject(x) || (s.required||[]).some(k=>!has(x,k))) return false;
    for (const [k,v] of Object.entries(x)) {
      if (!has(s.properties||{},k)) { if(s.additionalProperties===false)return false; }
      else if(!valid(s.properties[k],v))return false;
    }
  }
  if (s.type==='array') {
    if(!Array.isArray(x) || (s.maxItems!==undefined && x.length>s.maxItems) || (s.minItems!==undefined && x.length<s.minItems))return false;
    if(s.items && !x.every(v=>valid(s.items,v)))return false;
  }
  if (s.type==='string') {
    if(typeof x!=='string' || (s.minLength!==undefined && x.length<s.minLength) || (s.maxLength!==undefined && x.length>s.maxLength))return false;
    if(s.pattern && !new RegExp(s.pattern).test(x))return false;
  }
  if (s.type==='boolean' && typeof x!=='boolean')return false;
  if (s.type==='integer') {
    if(!Number.isInteger(x) || (s.minimum!==undefined && x<s.minimum) || (s.maximum!==undefined && x>s.maximum))return false;
  }
  return true;
}

// RFC 9728: tell the client where to find the protected resource metadata so it can start OAuth.
function challenge(req) { return `Bearer resource_metadata="${new URL(req.url).origin}/.well-known/oauth-protected-resource", scope="jobs:read jobs:write"`; }
function unauthorized(req,message='Bearer authentication required') { return json({error:message},401,{'WWW-Authenticate':challenge(req)}); }
function json(value,status=200,extra={}) { return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...extra}}); }
function toolResult(data, isError=false) {return {content:[{type:'text',text:JSON.stringify(data)}],isError};}
class APIError extends Error {
  constructor(step,status,message) { super(message);this.step=step;this.status=status; }
}
async function api(auth,step,path,body,key) {
  const headers = {Authorization:auth,Accept:'application/json'};
  if(body!==undefined)headers['Content-Type']='application/json';
  if(key)headers['Idempotency-Key']=key;
  let res;
  try {
    res=await fetch(BASE+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
  } catch {throw new APIError(step,0,(step==='createDraft'||step==='submitInterview')?'Write outcome unknown. Do not retry automatically.':'CareerDrop API connection failed.');}
  if(!res.ok)throw new APIError(step,res.status,(step==='createDraft'||step==='submitInterview')&&res.status>=500?'Write outcome unknown. Check the admin dashboard before retrying.':'CareerDrop returned an HTTP error.');
  let data;
  try {data=await res.json();} catch {throw new APIError(step,res.status,(step==='createDraft'||step==='submitInterview')?'Unverified write outcome: non-JSON response.':'Unexpected API response.');}
  return data;
}
function metaOK(m) {
  return isObject(m)&&['categories','sources'].every(k=>Array.isArray(m[k])&&m[k].every(e=>isObject(e)&&typeof e.slug==='string'&&typeof e.name==='string'));
}
function dupOK(d) {
  return isObject(d)&&typeof d.isDuplicate==='boolean'&&typeof d.hasPossibleDuplicates==='boolean'&&Array.isArray(d.matches)&&d.matches.every(m=>isObject(m)&&typeof m.id==='string'&&typeof m.title==='string'&&typeof m.company==='string'&&typeof m.status==='string'&&['exact','possible'].includes(m.level));
}
function onlyDuplicateFields(j) {
  return {title:j.title,company:{name:j.company.name},workMode:j.workMode,...(has(j,'city')?{city:j.city}:{}),...(has(j,'sourceUrl')?{sourceUrl:j.sourceUrl}:{})};
}
async function getMeta(auth) {
  const m=await api(auth,'getMeta','/meta');
  if(!metaOK(m))throw new APIError('getMeta',200,'Unexpected metadata response. Draft creation blocked.');
  return m;
}
async function checkDuplicate(auth,data) {
  const d=await api(auth,'checkDuplicate','/jobs/check-duplicate',data);
  if(!dupOK(d))throw new APIError('checkDuplicate',200,'Unexpected duplicate response. Draft creation blocked.');
  return d;
}
// Confirms the token is accepted before answering initialize/tools/list, so a client with an
// invalid or expired token gets a 401 challenge (and re-authorizes) instead of a tool list.
async function tokenAccepted(auth) {
  try { await api(auth,'auth','/meta'); return true; }
  catch(e) { return !(e instanceof APIError&&e.status===401); }
}
async function call(auth,name,args) {
  const tool=TOOLS.find(t=>t.name===name);
  if(!tool)return toolResult({error:'Unknown or non-permitted tool.'},true);
  if(!valid(tool.inputSchema,args))return toolResult({error:'Invalid fields, missing required values, unverified contact, or confirmation.'},true);
  try {
    if(name==='getMeta')return toolResult(await getMeta(auth));
    if(name==='checkDuplicate')return toolResult(await checkDuplicate(auth,args));
    if(name==='submitInterview') {
      const {confirmed,idempotencyKey,...payload}=args;
      if(payload.anonymous!==false){delete payload.author;delete payload.linkedin;}
      const result=await api(auth,name,'/interviews',payload,idempotencyKey);
      if(!isObject(result.data)||!result.data.id||typeof result.data.id!=='string'||result.data.status!=='PENDING')
        return toolResult({error:'Pending submission could not be verified. Check the admin queue before retrying.'},true);
      return toolResult({id:result.data.id,status:'PENDING'});
    }
    if(name==='createDraft') {
      const j=args.job;
      const m=await getMeta(auth);
      if((has(j,'categorySlug')&&!m.categories.some(x=>x.slug===j.categorySlug))||(has(j,'sourceSlug')&&!m.sources.some(x=>x.slug===j.sourceSlug)))return toolResult({error:'Category or source no longer valid. Revise preview and obtain fresh approval.'},true);
      for(const [a,b] of [['experienceMin','experienceMax'],['salaryMin','salaryMax']])if(has(j,a)&&has(j,b)&&j[a]>j[b])return toolResult({error:'Minimum exceeds maximum. Refresh the preview.'},true);
      const data=onlyDuplicateFields(j);
      if(!valid(DUP,data))return toolResult({error:'Duplicate-check data is invalid.'},true);
      const d=await checkDuplicate(auth,data);
      if(d.isDuplicate||d.matches.some(x=>x.level==='exact'))return toolResult({error:'Exact duplicate. No draft created.',duplicate:d},true);
      const possible=d.hasPossibleDuplicates||d.matches.some(x=>x.level==='possible');
      const matches=[...new Set(d.matches.filter(x=>x.level==='possible').map(x=>x.id))].sort();
      const approved=[...new Set(args.confirmedPossibleMatchIds||[])].sort();
      if(possible&&(!matches.length||JSON.stringify(matches)!==JSON.stringify(approved)))return toolResult({error:'Possible duplicate matches require review and exact match-ID confirmation. No draft created.',duplicate:d},true);
      const payload={...j,action:'draft',...(possible?{confirmNotDuplicate:true}:{})};
      const result=await api(auth,'createDraft','/jobs',payload,args.idempotencyKey);
      if(!isObject(result.data)||typeof result.data.id!=='string'||result.data.status!=='DRAFT')return toolResult({error:'Write outcome could not be verified as a draft; do not retry automatically.'},true);
      return toolResult({id:result.data.id,status:result.data.status,publicUrl:result.data.publicUrl??null});
    }
  }catch(e){
    if(e instanceof APIError&&e.status===401)return {unauthorized:true};
    return toolResult(e instanceof APIError?{error:e.message,step:e.step,httpStatus:e.status}: {error:'Unexpected adapter failure. Do not assume success.'},true);
  }
}
const supported=['2026-07-28','2025-11-25','2025-06-18','2025-03-26'];
export default async function handler(req) {
  // No browser CORS; reject unexpected Origin to guard DNS-rebinding.
  const origin=req.headers.get('origin');
  if(origin&&origin!==new URL(req.url).origin)return json({error:'Origin not allowed'},403);
  if(req.method!=='POST')return json({error:'POST required'},405,{Allow:'POST'});
  const auth=req.headers.get('authorization');
  if(!auth||!/^Bearer [^\s]+$/i.test(auth))return unauthorized(req);
  if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'JSON required'},415);
  let raw,msg;
  try{raw=await req.text();if(raw.length>100000)return json({error:'Request too large'},413);msg=JSON.parse(raw);}catch{return json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}},400);}
  if(!isObject(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')return json({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid Request'}},400);
  if(!has(msg,'id'))return new Response(null,{status:202,headers:{'Cache-Control':'no-store'}});
  const id=msg.id;
  if((msg.method==='initialize'||msg.method==='tools/list')&&!(await tokenAccepted(auth)))return unauthorized(req,'Invalid or expired token');
  const output=result=>json({jsonrpc:'2.0',id,result});
  if(msg.method==='server/discover')return output({supportedVersions:supported,capabilities:{tools:{}},serverInfo:{name:'careerdrop-publisher',version:'0.2.0'}});
  if(msg.method==='initialize')return output({protocolVersion:supported.includes(msg.params?.protocolVersion)?msg.params.protocolVersion:'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'careerdrop-publisher',version:'0.2.0'}});
  if(msg.method==='ping')return output({});
  if(msg.method==='tools/list')return output({tools:TOOLS});
  if(msg.method==='tools/call'){
    const r=await call(auth,msg.params?.name,msg.params?.arguments??{});
    return r?.unauthorized?unauthorized(req,'Invalid or expired token'):output(r);
  }
  return json({jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}});
}
