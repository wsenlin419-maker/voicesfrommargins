import test from 'node:test';
import assert from 'node:assert/strict';
import {handle,validConfig} from '../magazine-admin/worker.mjs';
const env={ACCESS_TEAM_DOMAIN:'example.cloudflareaccess.com',ACCESS_AUD:'magazine',ADMIN_EMAILS:'editor@example.com',CONTENTFUL_SPACE_ID:'space',CONTENTFUL_ENVIRONMENT:'master',CONTENTFUL_ENTRY_ID:'entry',CONTENTFUL_LOCALE:'en-US',CONTENTFUL_MANAGEMENT_TOKEN:'secret-for-test'};
const config={title:'The Margins Review',issue:'Living Edition',accent:'#8d9581',autoSync:true,includeVoices:true,order:[],exclude:['article-a'],overrides:{}};
const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',key.publicKey),kid:'test'};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function jwt(extra={}){const data=enc({alg:'RS256',kid:'test'})+'.'+enc({iss:'https://example.cloudflareaccess.com',aud:['magazine'],exp:Math.floor(Date.now()/1000)+600,email:'editor@example.com',...extra});return data+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(data))).toString('base64url');}
const host='https://admin.workers.dev', token=await jwt();
function req(path,opts={}){return new Request(host+path,{...opts,headers:{'Cf-Access-Jwt-Assertion':token,...opts.headers}});}
function fixture(){
 let entry={sys:{id:'entry',version:3,publishedVersion:2,contentType:{sys:{id:'magazineSettings'}}},fields:{configuration:{'en-US':config}}};
 let writes=0;return {writes:()=>writes,fetcher:async(url,opts={})=>{
  if(url.endsWith('/certs'))return Response.json({keys:[jwk]});
  assert.ok(url.startsWith('https://api.contentful.com/spaces/space/environments/master/entries/entry'));
  assert.equal(opts.headers.Authorization,'Bearer secret-for-test');
  if(opts.method==='PUT'){writes++;assert.equal(opts.headers['X-Contentful-Version'],String(entry.sys.version));if(url.endsWith('/published')){entry={...entry,sys:{...entry.sys,publishedVersion:entry.sys.version,version:entry.sys.version+1}};}else{entry={...entry,...JSON.parse(opts.body),sys:{...entry.sys,version:entry.sys.version+1}};}}
  return Response.json(entry);
 }};
}
const post=(version=3,headers={},configuration=config)=>req('/api/publish',{method:'POST',headers:{Origin:host,'Content-Type':'application/json','X-Magazine-Publish':'1',...headers},body:JSON.stringify({configuration,version})});
test('only valid configuration accepted',()=>{assert.ok(validConfig(config));assert.ok(!validConfig({...config,coverImage:'javascript:bad'}));assert.ok(!validConfig({...config,arbitrary:true}));});
test('authentication and email authorization',async()=>{const f=fixture();assert.equal((await handle(new Request(host+'/api/session'),env,'',f.fetcher)).status,401);assert.equal((await handle(req('/api/session',{headers:{'Cf-Access-Jwt-Assertion':await jwt({email:'stranger@example.com'})}}),env,'',f.fetcher)).status,403);assert.equal((await handle(req('/api/session',{headers:{'Cf-Access-Jwt-Assertion':await jwt({aud:['wrong']})}}),env,'',f.fetcher)).status,401);assert.equal((await handle(req('/api/session',{headers:{'Cf-Access-Jwt-Assertion':token.slice(0,-10)+'AAAAAAAAAA'}}),env,'',f.fetcher)).status,401);assert.equal(f.writes(),0);});
test('same-origin and optimistic version checks',async()=>{const f=fixture();assert.equal((await handle(post(3,{Origin:'https://evil.example'}),env,'',f.fetcher)).status,403);assert.equal((await handle(post(2),env,'',f.fetcher)).status,409);assert.equal(f.writes(),0);});
test('authorized publish updates only configured entry and returns new version',async()=>{const f=fixture();const session=await (await handle(req('/api/session'),env,'',f.fetcher)).json();assert.equal(session.version,3);assert.ok(!JSON.stringify(session).includes(env.CONTENTFUL_MANAGEMENT_TOKEN));const result=await handle(post(),env,'',f.fetcher);assert.equal(result.status,200);assert.deepEqual(await result.json(),{published:true,version:5});assert.equal(f.writes(),2);assert.equal((await handle(post(),env,'',f.fetcher)).status,409);});

test('runtime binding types and network failures return safe stage-specific diagnostics',async()=>{const f=fixture();const bad=await handle(req('/api/session'),{...env,ADMIN_EMAILS:['editor@example.com']},'',f.fetcher);assert.equal(bad.status,503);assert.match((await bad.json()).error,/ADMIN_EMAILS must be a Text variable/);const accessFailure=await handle(req('/api/session'),env,'',async()=>{throw Error('private upstream detail');});assert.equal(accessFailure.status,503);const a=await accessFailure.json();assert.match(a.error,/Access signing-key endpoint could not be reached/);assert.equal(a.code,'MAGAZINE_ADMIN_V2');assert.ok(!JSON.stringify(a).includes('private upstream detail'));const cmsFailure=await handle(req('/api/session'),env,'',async(url,opts)=>{if(url.endsWith('/certs'))return f.fetcher(url,opts);throw Error('private upstream detail');});assert.equal(cmsFailure.status,503);assert.match((await cmsFailure.json()).error,/Contentful management API could not be reached/);assert.equal(f.writes(),0);});
