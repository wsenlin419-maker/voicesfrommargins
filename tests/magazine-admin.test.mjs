import test from 'node:test';
import assert from 'node:assert/strict';
import {handle,validConfig} from '../magazine-admin/worker.mjs';
const env={ACCESS_TEAM_DOMAIN:'example.cloudflareaccess.com',ACCESS_AUD:'magazine',ADMIN_EMAILS:'editor@example.com',CONTENTFUL_SPACE_ID:'space',CONTENTFUL_ENVIRONMENT:'master',CONTENTFUL_ENTRY_ID:'entry',CONTENTFUL_LOCALE:'en-US',CONTENTFUL_MANAGEMENT_TOKEN:'secret-for-test'};
const config={title:'The Margins Review',issue:'Living Edition',accent:'#8d9581',autoSync:true,includeVoices:true,order:[],exclude:['article-a'],overrides:{}};
const host='https://admin.workers.dev';
const ctx={access:{aud:'magazine',getIdentity:async()=>({email:'editor@example.com'})}};
function req(path,opts={}){return new Request(host+path,opts);}
function fixture(){
 let entry={sys:{id:'entry',version:3,publishedVersion:2,contentType:{sys:{id:'magazineSettings'}}},fields:{configuration:{'en-US':config}}};
 let writes=0;return {writes:()=>writes,fetcher:async(url,opts={})=>{
  assert.ok(url.startsWith('https://api.contentful.com/spaces/space/environments/master/entries/entry'));
  assert.equal(opts.headers.Authorization,'Bearer secret-for-test');
  if(opts.method==='PUT'){writes++;assert.equal(opts.headers['X-Contentful-Version'],String(entry.sys.version));if(url.endsWith('/published')){entry={...entry,sys:{...entry.sys,publishedVersion:entry.sys.version,version:entry.sys.version+1}};}else{entry={...entry,...JSON.parse(opts.body),sys:{...entry.sys,version:entry.sys.version+1}};}}
  return Response.json(entry);
 }};
}
const post=(version=3,headers={},configuration=config)=>req('/api/publish',{method:'POST',headers:{Origin:host,'Content-Type':'application/json','X-Magazine-Publish':'1',...headers},body:JSON.stringify({configuration,version})});
test('only valid configuration accepted',()=>{assert.ok(validConfig(config));assert.ok(!validConfig({...config,coverImage:'javascript:bad'}));assert.ok(!validConfig({...config,arbitrary:true}));});
test('requires trusted platform identity, correct audience and authorized email',async()=>{const f=fixture();assert.equal((await handle(req('/api/session',{headers:{'Cf-Access-Jwt-Assertion':'forged'}}),env,'',f.fetcher)).status,401);assert.equal((await handle(req('/api/session'),env,'',f.fetcher,{access:{aud:'wrong',getIdentity:ctx.access.getIdentity}})).status,403);assert.equal((await handle(req('/api/session'),env,'',f.fetcher,{access:{aud:'magazine',getIdentity:async()=>({email:'stranger@example.com'})}})).status,403);assert.equal(f.writes(),0);});
test('same-origin and optimistic version checks',async()=>{const f=fixture();assert.equal((await handle(post(3,{Origin:'https://evil.example'}),env,'',f.fetcher,ctx)).status,403);assert.equal((await handle(post(2),env,'',f.fetcher,ctx)).status,409);assert.equal(f.writes(),0);});
test('authorized publish updates only configured entry and returns new version',async()=>{const f=fixture();const session=await (await handle(req('/api/session'),env,'',f.fetcher,ctx)).json();assert.equal(session.version,3);assert.ok(!JSON.stringify(session).includes(env.CONTENTFUL_MANAGEMENT_TOKEN));const result=await handle(post(),env,'',f.fetcher,ctx);assert.equal(result.status,200);assert.deepEqual(await result.json(),{published:true,version:5});assert.equal(f.writes(),2);assert.equal((await handle(post(),env,'',f.fetcher,ctx)).status,409);});
test('runtime binding types and identity or network failures are safe',async()=>{const f=fixture();const bad=await handle(req('/api/session'),{...env,ADMIN_EMAILS:['editor@example.com']},'',f.fetcher,ctx);assert.equal(bad.status,503);assert.match((await bad.json()).error,/must be Text variables/);const fail=await handle(req('/api/session'),env,'',f.fetcher,{access:{aud:'magazine',getIdentity:async()=>{throw Error('private detail');}}});assert.equal(fail.status,503);const a=await fail.json();assert.equal(a.code,'MAGAZINE_ADMIN_V4');assert.ok(!JSON.stringify(a).includes('private detail'));const cms=await handle(req('/api/session'),env,'',async()=>{throw Error('private detail');},ctx);assert.equal(cms.status,503);assert.match((await cms.json()).error,/Contentful management API could not be reached/);assert.equal(f.writes(),0);});

test('runtime fetch preserves global receiver and prevents credential redirects',async()=>{const original=globalThis.fetch;const f=fixture();try{globalThis.fetch=function(url,opts){assert.equal(this,globalThis);return f.fetcher(url,opts);};const result=await handle(req('/api/session'),env,'',undefined,ctx);assert.equal(result.status,200);}finally{globalThis.fetch=original;}let calls=0;const redirect=await handle(req('/api/session'),env,'',async(url,opts)=>{calls++;assert.equal(opts.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://untrusted.example'}});},ctx);assert.equal(redirect.status,502);assert.equal(calls,1);assert.match((await redirect.json()).error,/unexpected redirect/);});
