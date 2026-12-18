import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../../netlify/functions/careerdrop-mcp.mjs';
const meta={categories:[{slug:'frontend',name:'Frontend'}],sources:[{slug:'website',name:'Website'}]};
const noDup={isDuplicate:false,hasPossibleDuplicates:false,matches:[]};
const possible={isDuplicate:false,hasPossibleDuplicates:true,matches:[{id:'p1',title:'Engineer',company:'Example',status:'DRAFT',level:'possible'}]};
const exact={isDuplicate:true,hasPossibleDuplicates:false,matches:[{id:'p2',title:'Engineer',company:'Example',status:'DRAFT',level:'exact'}]};
const job={title:'Engineer',company:{name:'Example'},workMode:'REMOTE',employmentType:'FULL_TIME',categorySlug:'frontend'};
let calls=[],dup=noDup,metaResult=meta,writeBody,writeStatus=201,metaStatus=200;
globalThis.fetch=async(url,opts)=>{
 calls.push([url,opts.method]); assert.equal(opts.headers.Authorization,'Bearer mock-test-only');
 if(url.endsWith('/meta'))return metaStatus===200?Response.json(metaResult):new Response('{}',{status:metaStatus});
 if(url.endsWith('/check-duplicate'))return Response.json(dup);
 if(url.endsWith('/interviews')){writeBody=JSON.parse(opts.body);assert.equal(opts.headers['Idempotency-Key'],'test-key-12345');return Response.json({data:{id:'mock2',status:'PENDING'}},{status:201});}
 if(url.endsWith('/jobs')){writeBody=JSON.parse(opts.body);assert.equal(opts.headers['Idempotency-Key'],'test-key-12345');return Response.json({data:{id:'mock1',status:'DRAFT',publicUrl:null}},{status:writeStatus});}
 throw Error('Unexpected URL');
};
async function rpc(method,params,auth=true){
 const headers={'content-type':'application/json',...(auth?{authorization:'Bearer mock-test-only'}:{})};
 const r=await handler(new Request('https://careerdrop.netlify.app/api/v1/mcp',{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));
 return {status:r.status,body:await r.json()};
}
const invoke=async(name,args)=>(await rpc('tools/call',{name,arguments:args})).body.result;
const create=async(overrides={})=>invoke('createDraft',{job,confirmed:true,idempotencyKey:'test-key-12345',...overrides});
const reset=()=>{calls=[];dup=noDup;metaResult=meta;writeBody=undefined;writeStatus=201;metaStatus=200;};
test('missing authentication forbidden',async()=>{reset();assert.equal((await rpc('tools/list',{},false)).status,401);assert.equal(calls.length,0)});
test('401 carries the OAuth protected-resource challenge',async()=>{reset();const r=await handler(new Request('https://careerdrop.netlify.app/api/v1/mcp',{method:'POST',headers:{'content-type':'application/json'},body:'{"jsonrpc":"2.0","id":1,"method":"initialize"}'}));assert.equal(r.status,401);const h=r.headers.get('www-authenticate');assert.match(h,/^Bearer resource_metadata="https:\/\/careerdrop\.netlify\.app\/\.well-known\/oauth-protected-resource"/);assert.match(h,/scope="jobs:read jobs:write"/)});
test('a token the API rejects gets a 401 challenge on initialize and tools/list',async()=>{reset();metaStatus=401;for(const m of ['initialize','tools/list']){const r=await rpc(m,{});assert.equal(r.status,401)}});
test('a token the API rejects mid-call gets a 401 challenge, not a tool error',async()=>{reset();metaStatus=401;const r=await rpc('tools/call',{name:'getMeta',arguments:{}});assert.equal(r.status,401)});
test('discovery exposes only four permitted tools',async()=>{reset();assert.deepEqual((await rpc('tools/list',{})).body.result.tools.map(t=>t.name),['getMeta','checkDuplicate','createDraft','submitInterview'])});
test('getMeta uses documented route',async()=>{reset();assert.equal((await invoke('getMeta',{})).isError,false);assert.ok(calls[0][0].endsWith('/meta'))});
test('duplicate check uses actual route',async()=>{reset();assert.equal((await invoke('checkDuplicate',{title:job.title,company:job.company,workMode:'REMOTE'})).isError,false);assert.ok(calls[0][0].endsWith('/check-duplicate'))});
test('missing confirmation, fake publish parameter and missing required field are rejected',async()=>{reset();assert.equal((await create({confirmed:false})).isError,true);assert.equal((await create({job:{...job,action:'publish'}})).isError,true);assert.equal((await create({job:{...job,workMode:undefined}})).isError,true);assert.equal(calls.length,0)});
test('unverified public contact rejected',async()=>{reset();assert.equal((await create({job:{...job,applicationMethods:[{type:'EMAIL',email:'test@example.invalid'}]}})).isError,true);assert.equal(calls.length,0)});
test('invalid live category prevents write',async()=>{reset();assert.equal((await create({job:{...job,categorySlug:'unknown'}})).isError,true);assert.equal(calls.length,1)});
test('malformed metadata or duplicate result prevents write',async()=>{reset();metaResult={};assert.equal((await create()).isError,true);reset();dup={};assert.equal((await create()).isError,true);assert.equal(calls.length,2)});
test('exact duplicates blocked',async()=>{reset();dup=exact;assert.equal((await create()).isError,true);assert.equal(calls.length,2)});
test('possible duplicates need exact approved IDs',async()=>{reset();dup=possible;assert.equal((await create()).isError,true);assert.equal((await create({confirmedPossibleMatchIds:['wrong']})).isError,true);assert.equal(writeBody,undefined);assert.equal((await create({confirmedPossibleMatchIds:['p1']})).isError,false);assert.equal(writeBody.confirmNotDuplicate,true)});
test('creates only draft after metadata and duplicate checks',async()=>{reset();assert.equal((await create()).isError,false);assert.equal(writeBody.action,'draft');assert.equal(writeBody.confirmNotDuplicate,undefined);assert.deepEqual(calls.map(c=>c[0].split('/api/v1')[1]),['/meta','/jobs/check-duplicate','/jobs']);});
test('failed write is error, no automatic retry',async()=>{reset();writeStatus=500;assert.equal((await create()).isError,true);assert.equal(calls.length,3)});

test('interviews need approval and default to anonymous pending review',async()=>{
 reset();
 const args={companyName:'Example',role:'Engineer',total:3,idempotencyKey:'test-key-12345',author:'Private'};
 assert.equal((await invoke('submitInterview',args)).isError,true);
 assert.equal((await invoke('submitInterview',{...args,confirmed:true,status:'APPROVED'})).isError,true);
 assert.equal(writeBody,undefined);
 const result=await invoke('submitInterview',{...args,confirmed:true});
 assert.deepEqual(JSON.parse(result.content[0].text),{id:'mock2',status:'PENDING'});
 assert.deepEqual(writeBody,{companyName:'Example',role:'Engineer',total:3});
});
