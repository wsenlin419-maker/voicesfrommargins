// Same-origin authenticated editor. Never expose the CMA token to browsers.
const SITE='https://marginsmeaning.org';
const LIMIT=262144;
const text=(v,n=4096)=>typeof v==='string'&&v.length<=n;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,allowed)=>Object.keys(v).every(k=>allowed.includes(k));
const id=v=>text(v,256)&&v.length>0&&!['__proto__','prototype','constructor'].includes(v);
const https=v=>v===''||(text(v,4096)&&(()=>{try{return new URL(v).protocol==='https:';}catch{return false;}})());
function validConfig(c){
 if(!object(c)||!keys(c,['title','issue','subtitle','coverImage','contentsImage','volume','number','date','accent','autoSync','includeVoices','order','exclude','overrides','editorial','coverFit','coverPosition','contentsFit','contentsPosition','contentsHeight','coverInk','coverLeft','coverTop','coverMastScale','editorialTeam','teamTitle','teamNote','editorialDesign','closingDesign','editorialFormat','closingFormat']))return false;
 if(!text(c.title,200)||!c.title.trim()||!text(c.issue,200)||!c.issue.trim())return false;
 for(const k of ['subtitle','volume','number','date','coverLeft','teamTitle'])if(c[k]!==undefined&&!text(c[k]))return false;
 for(const k of ['editorial','teamNote'])if(c[k]!==undefined&&!text(c[k],65536))return false;
 for(const k of ['editorialFormat','closingFormat'])if(c[k]!==undefined&&!['rich','legacy'].includes(c[k]))return false;
 const noteFonts=['caslon','gupter','inter','federo','bodoni'],alignments=['left','center','right','justify'];
 for(const k of ['editorialDesign','closingDesign'])if(c[k]!==undefined){const d=c[k];if(!object(d)||!keys(d,['title','headingFont','headingSize','headingAlign','headingBold','headingItalic','font','size','align','bold','italic','leading','width']))return false;for(const [a,v] of Object.entries(d)){if(a==='title'){if(!text(v,200))return false;}else if(['font','headingFont'].includes(a)){if(!noteFonts.includes(v))return false;}else if(['align','headingAlign'].includes(a)){if(!alignments.includes(v))return false;}else if(['bold','italic','headingBold','headingItalic'].includes(a)){if(typeof v!=='boolean')return false;}else{const [min,max]={headingSize:[15,42],size:[9,20],leading:[1.2,2],width:[60,100]}[a];if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)return false;}}}
 for(const k of ['coverImage','contentsImage'])if(c[k]!==undefined&&!https(c[k]))return false;
 if(!/^#[0-9a-f]{6}$/i.test(c.accent)||typeof c.autoSync!=='boolean'||typeof c.includeVoices!=='boolean')return false;
 for(const k of ['order','exclude'])if(!Array.isArray(c[k])||c[k].length>2000||!c[k].every(id)||new Set(c[k]).size!==c[k].length)return false;
 for(const k of ['coverFit','contentsFit'])if(c[k]!==undefined&&!['cover','contain',''].includes(c[k]))return false;
 for(const k of ['coverPosition','contentsPosition'])if(c[k]!==undefined&&!['center','top','bottom','left','right',''].includes(c[k]))return false;
 if(c.contentsHeight!==undefined&&!['small','medium','large',''].includes(c.contentsHeight))return false;
 for(const [k,min,max] of [['coverTop',4,14],['coverMastScale',80,115]])if(c[k]!==undefined&&(typeof c[k]!=='number'||!Number.isFinite(c[k])||c[k]<min||c[k]>max))return false;
 if(c.coverInk!==undefined&&!['auto','dark','light'].includes(c.coverInk))return false;
 if(c.editorialTeam!==undefined&&(!Array.isArray(c.editorialTeam)||c.editorialTeam.length>200||!c.editorialTeam.every(m=>object(m)&&keys(m,['name','role','affiliation'])&&text(m.name,200)&&text(m.role,200)&&text(m.affiliation,400))))return false;
 if(!object(c.overrides)||Object.keys(c.overrides).length>2000)return false;
 return Object.entries(c.overrides).every(([k,o])=>id(k)&&object(o)&&keys(o,['title','excerpt','coverImage','layout','headlinePrefix','headlineDisplay','section','columns','titleSize','bodySize','imageSize','imageFit','imagePosition','titlePx','bodyPx','leading','columnGap','imagePx','imageWidth','inlineImages','titleAlign','titleFont'])&&Object.entries(o).every(([k,v])=>k==='inlineImages'?object(v)&&Object.keys(v).length<=200&&Object.entries(v).every(([i,d])=>/^\d{1,4}$/.test(i)&&object(d)&&keys(d,['url','placement','width','ratio','fit','position','caption'])&&Object.entries(d).every(([a,b])=>a==='url'?https(b):a==='placement'?['','wide'].includes(b):a==='width'?typeof b==='number'&&b>=50&&b<=100:a==='ratio'?typeof b==='number'&&b>=.5&&b<=3:a==='fit'?['','contain','cover'].includes(b):a==='position'?['','center','top','bottom','left','right'].includes(b):text(b,1000))):k==='coverImage'?https(v):k==='layout'?['','auto','text','photo','feature','banner','split'].includes(v):k==='titleAlign'?['','left','center','right'].includes(v):k==='titleFont'?['','federo','gupter','caslon'].includes(v):k==='section'?['','Research','Writing','Field Notes','Blog'].includes(v):k==='columns'?['','1','2','3'].includes(v):['titleSize','bodySize','imageSize'].includes(k)?['','small','large'].includes(v):k==='imageFit'?['','cover','contain'].includes(v):k==='imagePosition'?['','center','top','bottom','left','right'].includes(v):Object.hasOwn({titlePx:[18,54],bodyPx:[7,15],leading:[1.15,1.9],columnGap:[6,24],imagePx:[60,320],imageWidth:[20,55]},k)?(()=>{const [min,max]={titlePx:[18,54],bodyPx:[7,15],leading:[1.15,1.9],columnGap:[6,24],imagePx:[60,320],imageWidth:[20,55]}[k];return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;})():text(v,16384)));
}
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});}
function error(status,message){return Object.assign(new Error(message),{status});}
// Prefer platform-verified identity for a directly invoked Access-protected Worker.
async function authenticate(req,env,fetcher,ctx){
 if(!env.ACCESS_AUD||!env.ADMIN_EMAILS)throw error(503,'Administrator access is not configured.');
 if(typeof env.ACCESS_AUD!=='string'||typeof env.ADMIN_EMAILS!=='string')throw error(503,'ACCESS_AUD and ADMIN_EMAILS must be Text variables.');
 if(!ctx?.access)throw error(401,'Cloudflare Access did not authenticate this Worker invocation. Keep Worker Access enabled.');
 const audience=ctx.access.aud;
 if(!(Array.isArray(audience)?audience:[audience]).includes(env.ACCESS_AUD.trim()))throw error(403,'Access application audience does not match ACCESS_AUD.');
 let identity;
 try{identity=await ctx.access.getIdentity();}catch{throw error(503,'Cloudflare Access could not retrieve the authenticated identity.');}
 const email=typeof identity?.email==='string'?identity.email.trim().toLowerCase():'';
 if(!email||!env.ADMIN_EMAILS.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).includes(email))throw error(403,'This account is not an authorized magazine editor.');
 return email;
}
function cmsBase(env){
 for(const k of ['CONTENTFUL_SPACE_ID','CONTENTFUL_ENVIRONMENT','CONTENTFUL_ENTRY_ID','CONTENTFUL_LOCALE'])if(!text(env[k],200)||!env[k].trim())throw error(503,'Missing or invalid runtime Text variable: '+k+'.');
 if(typeof env.CONTENTFUL_MANAGEMENT_TOKEN!=='string'||!env.CONTENTFUL_MANAGEMENT_TOKEN.trim())throw error(503,'Missing runtime Secret: CONTENTFUL_MANAGEMENT_TOKEN.');
 return 'https://api.contentful.com/spaces/'+encodeURIComponent(env.CONTENTFUL_SPACE_ID)+'/environments/'+encodeURIComponent(env.CONTENTFUL_ENVIRONMENT)+'/entries/'+encodeURIComponent(env.CONTENTFUL_ENTRY_ID);
}
async function cma(env,fetcher,suffix='',method='GET',version,body){
 const target=cmsBase(env)+suffix;
 const token=env.CONTENTFUL_MANAGEMENT_TOKEN.trim();
 if(!/^[\x21-\x7e]+$/.test(token))throw error(503,'CONTENTFUL_MANAGEMENT_TOKEN must contain only the token, without spaces or line breaks.');
 const headers={'Authorization':'Bearer '+token,'Content-Type':'application/vnd.contentful.management.v1+json'};
 if(version!==undefined)headers['X-Contentful-Version']=String(version);
 let res;try{res=await fetcher(target,{method,headers,redirect:'manual',...(body?{body:JSON.stringify(body)}:{})});}catch(e){
  const msg=typeof e?.message==='string'?e.message:'';
  const reason=/illegal invocation/i.test(msg)?'runtime fetch binding':/invalid header|invalid byte|bytestring/i.test(msg)?'invalid request header':/timeout|timed out/i.test(msg)?'connection timeout':/dns/i.test(msg)?'DNS resolution':/TLS|SSL|certificate/i.test(msg)?'TLS connection':'network request failure';
  throw error(503,'Contentful management API could not be reached ('+reason+').');
 }
 if(res.status>=300&&res.status<400)throw error(502,'Contentful returned an unexpected redirect (HTTP '+res.status+'). Credentials were not forwarded.');
 if(!res.ok)throw error(res.status===409?409:res.status===429?429:502,res.status===409?'Configuration changed in Contentful. Reload before publishing.':res.status===429?'Contentful is rate limiting requests. Try again shortly.':'Contentful rejected the request ('+res.status+'). Check the server configuration.');
 try{return await res.json();}catch{throw error(502,'Contentful management API returned invalid JSON.');}
}
function inspect(entry,env){
 if(entry.sys?.contentType?.sys?.id!=='magazineSettings'||entry.sys?.id!==env.CONTENTFUL_ENTRY_ID)throw error(503,'The configured Contentful entry is not Magazine Settings.');
 const config=entry.fields?.configuration?.[env.CONTENTFUL_LOCALE];
 if(!object(config)||!Number.isInteger(entry.sys.version))throw error(503,'Magazine configuration or locale not found.');
 return {configuration:config,version:entry.sys.version,hasUnpublishedChanges:entry.sys.version!==entry.sys.publishedVersion+1};
}
async function handle(request,env,studio,fetcher=(input,init)=>globalThis.fetch(input,init),ctx,bundle={}){
 let stage='request';
 try{
  const url=new URL(request.url);
  stage='administrator authentication';
  const email=await authenticate(request,env,fetcher,ctx);
  stage='authenticated request';
  if(url.pathname==='/api/diagnostics'&&request.method==='GET'){
   stage='Contentful connection diagnostics';
   const target=cmsBase(env);
   const token=env.CONTENTFUL_MANAGEMENT_TOKEN.trim();
   if(!/^[\x21-\x7e]+$/.test(token))throw error(503,'Invalid management token format.');
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
   const fingerprint=Array.from(new Uint8Array(digest).slice(0,8),b=>b.toString(16).padStart(2,'0')).join('');
   const probe=async target=>{
    try{
     const r=await fetcher(target,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'manual',cache:'no-store'});
     const status=r.status;
     if(r.body)await r.body.cancel();
     return status;
    }catch{return 'network_error';}
   };
   const [accountStatus,entryStatus]=await Promise.all([probe('https://api.contentful.com/users/me'),probe(target)]);
   return json({code:'MAGAZINE_ADMIN_V5',tokenFingerprint:fingerprint,accountStatus,entryStatus});
  }
  if(url.pathname==='/api/session'&&request.method==='GET'){
   stage='Contentful configuration read';
   const state=inspect(await cma(env,fetcher),env);
   return json({email,...state});
  }
  if(url.pathname==='/api/upload-image'){
   if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||request.headers.get('X-Magazine-Publish')!=='1')return json({error:'Invalid upload request.'},403);
   const mime=request.headers.get('Content-Type'),extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'},ext=Object.hasOwn(extensions,mime)?extensions[mime]:null,max=5*1024*1024;
   if(!ext||Number(request.headers.get('Content-Length')||0)>max)return json({error:'Choose JPEG, PNG or WebP up to 5 MB.'},400);
   const reader=request.body?.getReader();if(!reader)return json({error:'No image supplied.'},400);
   let size=0;const chunks=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return json({error:'Image exceeds 5 MB.'},413);}chunks.push(value);}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
   const sig=(a,b)=>a.every((x,i)=>bytes[b+i]===x),valid=mime==='image/jpeg'?sig([255,216,255],0):mime==='image/png'?sig([137,80,78,71,13,10,26,10],0):sig([82,73,70,70],0)&&sig([87,69,66,80],8);
   if(!valid)return json({error:'The selected file is not a valid supported image.'},400);
   cmsBase(env);const token=env.CONTENTFUL_MANAGEMENT_TOKEN.trim(),space=encodeURIComponent(env.CONTENTFUL_SPACE_ID),locale=env.CONTENTFUL_LOCALE,assets='https://api.contentful.com/spaces/'+space+'/environments/'+encodeURIComponent(env.CONTENTFUL_ENVIRONMENT)+'/assets';
   async function assetRequest(target,method,body,version,binary=false){
    const headers={Authorization:'Bearer '+token,'Content-Type':binary?'application/octet-stream':'application/vnd.contentful.management.v1+json'};
    if(version!==undefined)headers['X-Contentful-Version']=String(version);
    const r=await fetcher(target,{method,headers,redirect:'manual',...(body!==undefined?{body:binary?body:JSON.stringify(body)}:{})});
    if(!r.ok)throw error(502,'Contentful image upload step failed (HTTP '+r.status+'). Check Media permissions.');
    return r.status===204||r.status===202?null:r.json();
   }
   stage='image upload';
   const upload=await assetRequest('https://upload.contentful.com/spaces/'+space+'/uploads','POST',bytes,undefined,true);
   if(!id(upload?.sys?.id))throw error(502,'Upload was not confirmed.');
   const name='magazine-'+crypto.randomUUID()+'.'+ext;
   let asset=await assetRequest(assets,'POST',{fields:{title:{[locale]:name},file:{[locale]:{contentType:mime,fileName:name,uploadFrom:{sys:{type:'Link',linkType:'Upload',id:upload.sys.id}}}}}});
   if(!id(asset?.sys?.id))throw error(502,'Media asset creation not confirmed.');
   const path=assets+'/'+encodeURIComponent(asset.sys.id);
   await assetRequest(path+'/files/'+encodeURIComponent(locale)+'/process','PUT');
   for(let i=0;i<12;i++){asset=await assetRequest(path,'GET');if(asset.fields?.file?.[locale]?.url)break;await new Promise(r=>setTimeout(r,1000));}
   if(!asset.fields?.file?.[locale]?.url||!Number.isInteger(asset.sys?.version))throw error(502,'Image processing is incomplete. Check the new asset in Contentful Media.');
   asset=await assetRequest(path+'/published','PUT',undefined,asset.sys.version);
   const raw=asset?.fields?.file?.[locale]?.url,src=typeof raw==='string'?(raw.startsWith('//')?'https:'+raw:raw):'';
   if(!src||!https(src))throw error(502,'Published media URL not confirmed. Check Contentful Media.');
   return json({url:src});
  }
  if(url.pathname==='/api/publish'){
   if(request.method!=='POST')return json({error:'POST required.'},405);
   if(request.headers.get('Origin')!==url.origin||request.headers.get('X-Magazine-Publish')!=='1'||!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Invalid request origin.'},403);
   if(Number(request.headers.get('Content-Length')||0)>LIMIT)return json({error:'Configuration is too large.'},413);
   const reader=request.body?.getReader();if(!reader)return json({error:'Missing request body.'},400);
   const chunks=[];let size=0;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT){await reader.cancel();return json({error:'Configuration is too large.'},413);}chunks.push(value);}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
   let payload;try{payload=JSON.parse(new TextDecoder().decode(bytes));}catch{return json({error:'Invalid JSON.'},400);}
   if(!object(payload)||!keys(payload,['configuration','version'])||!validConfig(payload.configuration)||!Number.isInteger(payload.version))return json({error:'Invalid magazine configuration.'},400);
   const existing=await cma(env,fetcher),state=inspect(existing,env);
   if(state.version!==payload.version||state.hasUnpublishedChanges)return json({error:'Contentful contains newer or unpublished changes. Review them there before reloading this editor.'},409);
   const fields={...existing.fields,configuration:{...existing.fields.configuration,[env.CONTENTFUL_LOCALE]:payload.configuration}};
   const updated=await cma(env,fetcher,'','PUT',state.version,{fields,...(existing.metadata?{metadata:existing.metadata}:{})});
   if(!Number.isInteger(updated.sys?.version))throw error(502,'Configuration may have been saved as a draft. Check Contentful before retrying.');
   let published;
   try{published=await cma(env,fetcher,'/published','PUT',updated.sys.version);}catch{throw error(502,'Saved to Contentful as a draft, but publication failed. Review and publish the draft in Contentful before retrying.');}
   const next=inspect(published,env);
   if(next.hasUnpublishedChanges)throw error(502,'Publication was not confirmed. Check Contentful before retrying.');
   return json({published:true,version:next.version});
  }
  if(url.pathname.startsWith('/api/'))return json({error:'Not found.'},404);
  if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'Method not allowed.'},405);
  if(url.pathname==='/'&&!url.searchParams.has('magazine-preview'))return Response.redirect(new URL('/magazine-studio.html',url),302);
  if(url.pathname==='/magazine-studio.html')return new Response(studio,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'}});
  if(url.pathname==='/assets/magazine.js'&&bundle.reader)return new Response(bundle.reader,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store'}});
  if(url.pathname==='/assets/magazine.css'&&bundle.styles)return new Response(bundle.styles,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-store'}});
  if(bundle.site&&(url.pathname==='/'||url.pathname==='/index.html')&&url.searchParams.get('magazine-preview')==='1'){
   const html=bundle.site.replace(/assets\/magazine\.css(?:\?[^"']*)?/g,'assets/magazine.css?v=20261209-richnotes-v12').replace(/assets\/magazine\.js(?:\?[^"']*)?/g,'assets/magazine.js?v=20261209-richnotes-v12');
   return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'}});
  }
  // The actual live reader runs in the same-origin iframe. Only known site
  // assets are proxied; no user credentials or upstream API secrets forwarded.
  if(!(url.pathname==='/'||url.pathname==='/index.html'||/^\/assets\/[a-zA-Z0-9_./-]+$/.test(url.pathname)||/^\/favicon(?:-[0-9]+)?\.(png|ico)$/.test(url.pathname)))return json({error:'Not found.'},404);
  const target=new URL(SITE);target.pathname=url.pathname;target.search=url.search;
  const upstream=await fetcher(target,{method:request.method,redirect:'manual',headers:{'Accept':request.headers.get('Accept')||'*/*'}});
  if(upstream.status>=300&&upstream.status<400)throw error(502,'Website preview returned an unexpected redirect.');
  const headers=new Headers();for(const h of ['Content-Type','Last-Modified','ETag'])if(upstream.headers.has(h))headers.set(h,upstream.headers.get(h));
  headers.set('Cache-Control','no-store');headers.set('X-Content-Type-Options','nosniff');headers.set('X-Frame-Options','SAMEORIGIN');
  return new Response(upstream.body,{status:upstream.status,headers});
 }catch(e){return json({error:e.status?e.message:'Unexpected service error during '+stage+'.',code:'MAGAZINE_ADMIN_V5'},e.status||503);}
}
export {handle,validConfig};
