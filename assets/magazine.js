/* Living digital edition. No CMS writes or secret management tokens. */
(function () {
    'use strict';
    const defaults = {title:'The Margins Review',issue:'Living Edition',subtitle:'An interdisciplinary publication by Margins & Meaning',coverImage:'',contentsImage:'',volume:'',number:'',date:'',accent:'#8c9380',autoSync:true,includeVoices:true,order:[],exclude:[],overrides:{},editorial:'',coverInk:'auto',coverLeft:'',coverTop:8,coverMastScale:100,editorialTeam:[],teamTitle:'Editorial Team',teamNote:'',editorialDesign:{},closingDesign:{}};
    const readerVersion='20261209-note-bold-v15';
    let paginationAudit=[];
    let config=defaults, pages=[], index=0, readMode=false, revision='', queued=false, settingsReady=false,settingsSource='github';
    const previewMode=new URLSearchParams(location.search).get('magazine-preview')==='1';
    const studioMode=previewMode&&new URLSearchParams(location.search).get('magazine-studio')==='1';
    let zoom=1, panelMode='', pageQuery='';
    const pageLabel=(p,i)=>i===0?config.title:(p.dataset.articleTitle||p.dataset.pageTitle||p.querySelector('.mm-mag-body h2')?.getAttribute('aria-label')||p.querySelector('.mm-mag-body h2')?.textContent||p.querySelector('.mm-mag-running span:last-child')?.textContent||'Page'+' '+(i+1));
    const $=id=>document.getElementById(id);
    // The magazine is English-only, independently of the website language.
    const loc=v=>{const value=typeof v==='string'?v:(v?.en||v?.['en-US']);return typeof value==='string'?value:'';};
    const text=v=>typeof v==='string'?v:'';
    // Match the reference's full-width display type without clipping long names.
    function fitDisplay(value,maxWidth,maxSize,minSize,font='Gupter'){
        const ctx=document.createElement('canvas').getContext('2d');if(!ctx)return maxSize;
        let size=maxSize;const display=String(value).toLocaleUpperCase();
        for(;size>minSize;size--){ctx.font='700 '+size+'px "'+font+'", Georgia, serif';if(ctx.measureText(display).width+display.length*size*.012<=maxWidth)break;}
        return size;
    }
    const overrideLoc=loc;
    const inlineImageCache=new Map();
    function imageMetadata(a){const hit=inlineImageCache.get(a.id);if(hit?.body===a.body)return hit.images;const blocks=markdown(a.body),images=blocks.flatMap(n=>n.tagName==='IMG'?[n]:[...n.querySelectorAll('img')]).map((n,i)=>({index:i,url:n.src,alt:n.alt}));inlineImageCache.set(a.id,{body:a.body,images});return images;}
    const sections=['Research','Writing','Field Notes','Blog'];
    function sectionFor(a,o){if(sections.includes(o?.section))return o.section;const c=String(a.category||'').toLowerCase();return a.voice||/field|voice|ethnograph/.test(c)?'Field Notes':/blog|opinion|commentary/.test(c)?'Blog':/writing|essay|fiction|poetry|creative/.test(c)?'Writing':'Research';}
    function artStyle(node,fit,position){if(node){node.style.objectFit=fit==='contain'?'contain':'cover';node.style.objectPosition=['center','top','bottom','left','right'].includes(position)?position:'center';}return node;}

    function el(tag, cls, value) {
        const n=document.createElement(tag); if(cls)n.className=cls;
        if(value!==undefined)n.textContent=value; return n;
    }
    function button(label,cls,action) {
        const b=el('button',cls,label);b.type='button';b.addEventListener('click',action);return b;
    }
    function safeUrl(value, image) {
        if(typeof value!=='string'||!value.trim())return '';
        try {const u=new URL(value,location.href);return (u.protocol==='https:'||(!image&&u.protocol==='http:'))?u.href:'';}catch(e){return '';}
    }
    function img(url,cls,alt) {
        const src=safeUrl(url,true);if(!url||!src)return null;
        const n=el('img',cls);n.alt=alt||'';n.loading='eager';n.addEventListener('error',()=>{n.hidden=true;});n.src=src;return n;
    }
    // Preserve standard Markdown formatting, but do not insert untrusted HTML.
    function markdown(value,editorialNote=false) {
        const source=text(value);
        if(!source)return [];
        if(typeof marked==='undefined')return source.split(/\n\n+/).map(s=>el('p','',s));
        let doc;
        try {doc=new DOMParser().parseFromString(marked.parse(source,editorialNote?{breaks:true}:undefined),'text/html');}catch(e){return [el('p','',source)];}
        const allowed=new Set('P H1 H2 H3 H4 H5 H6 UL OL LI BLOCKQUOTE PRE CODE STRONG B EM I U S DEL A IMG TABLE THEAD TBODY TR TH TD HR BR DIV SPAN SUP SUB FIGURE FIGCAPTION'.split(' '));
        const drop=new Set('SCRIPT STYLE IFRAME OBJECT EMBED FORM INPUT BUTTON VIDEO AUDIO SVG MATH LINK META'.split(' '));
        function clean(node) {
            if(node.nodeType===3)return document.createTextNode(node.nodeValue);
            if(node.nodeType!==1||drop.has(node.tagName))return null;
            if(node.tagName==='IMG')return img(node.getAttribute('src'),' ',node.getAttribute('alt'));
            const n=allowed.has(node.tagName)?el(node.tagName.toLowerCase()):document.createDocumentFragment();
            if(editorialNote&&node.tagName==='DIV'&&['left','center','right','justify'].includes(node.getAttribute('data-align')))n.style.textAlign=node.getAttribute('data-align');
            if(node.tagName==='A'){const u=safeUrl(node.getAttribute('href'),false);if(u){n.href=u;n.target='_blank';n.rel='noopener noreferrer';}}
            for(const ch of node.childNodes){const c=clean(ch);if(c)n.append(c);}
            return n;
        }
        return [...doc.body.childNodes].map(clean).filter(n=>n&&(n.nodeType!==3||n.textContent.trim())).map(n=>{
            if(n.nodeType===1)return n;const p=el('div');p.append(n);return p;
        });
    }
    function normalize(c) {
        const x=c&&typeof c==='object'&&!Array.isArray(c)?c:{};
        return {...defaults,...x,title:text(x.title)||defaults.title,issue:text(x.issue)||defaults.issue,
            accent:/^#[0-9a-f]{6}$/i.test(x.accent||'')?x.accent:defaults.accent,
            order:Array.isArray(x.order)?x.order.filter(v=>typeof v==='string'):[],
            exclude:Array.isArray(x.exclude)?x.exclude:[],
            overrides:x.overrides&&typeof x.overrides==='object'?x.overrides:{}};
    }
    function collection(settings=config) {
        const articles=typeof articlesDB==='undefined'?{}:articlesDB;
        let list=Object.entries(articles).map(([id,a])=>({id,category:a.category||'Research',title:loc(a.title),author:loc(a.author),date:loc(a.publishDate),sort:typeof a.publishDate==='object'?a.publishDate.en:loc(a.publishDate),excerpt:loc(a.excerpt),body:loc(a.body),image:a.coverUrl,voice:false}));
        if(settings.includeVoices!==false&&typeof getAllVoiceEntries==='function'){
            list.push(...getAllVoiceEntries().filter(v=>v.slug).map(v=>({id:'voice:'+v.slug,category:'Voices Archive',title:loc(v.title),author:loc(v.collectedBy),date:v.recordingDate||'',sort:'',excerpt:[loc(v.dialectName),loc(v.location)].filter(Boolean).join(' · '),body:loc(v.ethnographicNote),image:v.posterUrl,voice:true})));
        }
        const preferred=new Map(settings.order.map((v,i)=>[v,i]));
        return list.filter(a=>a.title&&!settings.exclude.includes(a.id)&&(settings.autoSync!==false||preferred.has(a.id)))
            
            .map(a=>{const o=Object.prototype.hasOwnProperty.call(settings.overrides,a.id)?settings.overrides[a.id]:null;return {...a,category:sectionFor(a,o),design:o||{},title:overrideLoc(o?.title)||a.title,excerpt:overrideLoc(o?.excerpt)||a.excerpt,image:text(o?.coverImage)||a.image,layout:o?.layout||'auto',headlinePrefix:overrideLoc(o?.headlinePrefix),headlineDisplay:overrideLoc(o?.headlineDisplay)};}).sort((a,b)=>sections.indexOf(a.category)-sections.indexOf(b.category)||(preferred.get(a.id)??Infinity)-(preferred.get(b.id)??Infinity)||text(b.sort).localeCompare(text(a.sort)));
    }
    function category(a) {
        return a.category;
    }
    // The kicker and main title are independent editorial fields. Never infer
    // a title split from the last word (which may be a person's surname).
    function articleHeading(a){return {prefix:category(a),display:a.headlineDisplay.trim()||a.title};}
    function original(a) {
        const link=el('a','mm-mag-original','Read original ↗');
        link.href=(a.voice?'#voice/':'#article/')+encodeURIComponent(a.voice?a.id.slice(6):a.id);
        link.addEventListener('click',e=>{e.preventDefault();if(a.voice){if(typeof openVoiceItem==='function')openVoiceItem(a.id.slice(6));}else if(typeof openArticle==='function')openArticle(a.id);});
        return link;
    }
    function editorialImage(list){return list.find(a=>a.layout==='photo'&&safeUrl(a.image,true))?.image||list.find(a=>safeUrl(a.image,true))?.image||'';}
    function cover(small,list=collection()) {
        const c=el('div',small?'mm-mag-mini mm-mag-editorial-cover':'mm-mag-page mm-mag-cover mm-mag-editorial-cover');
        const image=img(config.coverImage||editorialImage(list),'mm-mag-cover-art','');
        if(image){artStyle(image,config.coverFit,config.coverPosition);c.append(image);}
        const front=el('div','mm-mag-cover-front mm-mag-classic-front');
        const top=el('div','mm-mag-cover-top');
        const parts=config.title.match(/^(The)\s+(.+)$/i),mast=parts?parts[2]:config.title;
        const title=el(small?'strong':'h2','mm-mag-cover-masthead');
        title.setAttribute('aria-label',config.title);
        // Responsive nameplate: preserve the tall glyphs while fitting the
        // available cover width, independently of thumbnail or reader size.
        const ns='http://www.w3.org/2000/svg',wordmark=document.createElementNS(ns,'svg'),letters=document.createElementNS(ns,'text');
        wordmark.setAttribute('viewBox','0 0 376 72');wordmark.setAttribute('aria-hidden','true');wordmark.classList.add('mm-mag-nameplate-svg');
        letters.setAttribute('x','188');letters.setAttribute('y','60');letters.setAttribute('text-anchor','middle');
        letters.setAttribute('textLength','366');letters.setAttribute('lengthAdjust','spacingAndGlyphs');
        letters.textContent=mast;wordmark.append(letters);title.append(wordmark);
        c.style.setProperty('--mm-cover-top',numberIn(config.coverTop,4,14,8)+'%');
        c.style.setProperty('--mm-cover-mast-scale',String(numberIn(config.coverMastScale,80,115,100)/100));
        c.dataset.coverInk=config.coverInk==='light'?'light':config.coverInk==='dark'?'dark':'auto';
        top.append(el('span','mm-mag-cover-left',text(config.coverLeft)||text(config.date)||config.issue),el('span','mm-mag-cover-publisher',parts?parts[1]:''),el('span','mm-mag-cover-date',[config.volume,config.number].filter(Boolean).join(' · ')||(config.date?config.issue:'')));
        front.append(top,title);c.append(front);
        if(!image)c.append(el('div','mm-mag-cover-fallback',loc(config.subtitle)));
        return c;
    }
    function renderHome(list) {
        const c=$('mm-mag-home-cover');if(!c)return;
        c.replaceChildren(cover(true,list));$('mm-mag-home-title').textContent=config.title;
        $('mm-mag-home-count').textContent=config.issue+' · '+list.length+' '+'contributions';
    }
    function paper(section) {
        const page=el('section','mm-mag-page');
        const running=el('div','mm-mag-running');running.append(el('span','',config.title),el('span','',section));
        const body=el('div','mm-mag-body');
        const folio=el('div','mm-mag-folio');folio.append(el('span','',config.issue),el('span','mm-mag-num',''));
        page.append(running,body,folio);return {page,body};
    }
    function bodyBlocks(a){
        const blocks=markdown(a.body),images=blocks.flatMap(node=>node.tagName==='IMG'?[node]:[...node.querySelectorAll('img')]);
        // Authors use both real Markdown headings and standalone bold lines.
        // Give both the same magazine subheading style without changing
        // ordinary inline emphasis in prose or lists.
        for(const block of blocks){
            const candidates=[block,...block.querySelectorAll('h1,h2,h3,h4,h5,h6')];
            for(const node of candidates){
                const title=node.textContent.trim();
                const boldOnly=node.tagName==='P'&&title.length>0&&title.length<=160&&!node.querySelector('br,img,table,ul,ol')&&[...node.childNodes].every(n=>n.nodeType===3?!n.textContent.trim():n.nodeType===1&&['B','STRONG'].includes(n.tagName));
                if(/^H[1-6]$/.test(node.tagName)||boldOnly)node.classList.add('mm-mag-article-subheading');
            }
        }
        images.forEach((image,i)=>{
            const d=a.design?.inlineImages?.[String(i)]||{};
            const src=safeUrl(d.url,true);if(src)image.src=src;
            image.dataset.inlineImage=String(i);
            image.style.setProperty('--mm-inline-ratio',String(numberIn(d.ratio,.5,3,1.4)));
            image.style.setProperty('--mm-inline-width',numberIn(d.width,50,100,100)+'%');
            image.style.objectFit=d.fit==='cover'?'cover':'contain';
            image.style.objectPosition=['center','top','bottom','left','right'].includes(d.position)?d.position:'center';
            if(d.caption)image.dataset.caption=d.caption;
        });
        // Standalone image paragraphs/figures remain together; explicit wide
        // images get an entire full-width figure page, preserving reading order.
        for(let i=0;i<blocks.length;i++){
            const b=blocks[i],images=b.tagName==='IMG'?[b]:[...b.querySelectorAll('img')];
            if(images.length===1&&(!b.textContent.trim()||b.tagName==='FIGURE')){
                const image=images[0],d=a.design?.inlineImages?.[image.dataset.inlineImage]||{};
                if(image.dataset.caption){const fig=el('figure','mm-mag-inline-figure');fig.append(b,el('figcaption','',image.dataset.caption));blocks[i]=fig;}
                if(d.placement==='wide')blocks[i].dataset.wideFigure='1';
            }
        }
        return blocks;
    }
    function articleBlocks(a) {
        const heading=articleHeading(a);const arr=[el('div','mm-mag-kicker',heading.prefix),el('h2','',heading.display),el('p','mm-mag-byline',[a.author,a.date].filter(Boolean).join(' · '))];
        if(a.layout!=='text'){const im=img(a.image,'mm-mag-photo',a.title);if(im)arr.push(im);}
        if(a.excerpt)arr.push(el('p','mm-mag-deck',a.excerpt));
        arr.push(...bodyBlocks(a),original(a));return arr;
    }
    // Split text at real rendered line boundaries without losing inline markup.
    // Tables, images and code are kept together; oversized elements can scroll.
    // All paper slots use identical geometry in the measurement rack and spread.
    const fits=slot=>slot.clientHeight>0&&slot.scrollHeight<=slot.clientHeight+1&&slot.scrollWidth<=slot.clientWidth+1;
    const numberIn=(v,min,max,fallback)=>v!==undefined&&v!==null&&v!==''&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):fallback;
    function testFit(slot,node){slot.append(node);const ok=fits(slot);node.remove();return ok;}
    function splitTextBlock(block,probe,accept=node=>testFit(probe,node)) {
        if(!/^(P|DIV|BLOCKQUOTE|LI|PRE|CODE|SPAN|TD|TH|H[1-6])$/.test(block.tagName)||block.querySelector('img,table,ul,ol,button,iframe'))return null;
        const raw=block.textContent;if(raw.length<2)return null;
        const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT), nodes=[];
        let n,offset=0;while((n=walker.nextNode())){nodes.push({node:n,start:offset,end:offset+n.length});offset+=n.length;}
        if(!nodes.length)return null;
        const cuts=[];let count=0;for(const ch of raw){count+=ch.length;if(count<raw.length)cuts.push(count);}
        function fragment(cut,first){
            const hit=nodes.find(x=>cut<=x.end);if(!hit)return null;
            const range=document.createRange();range.selectNodeContents(block);
            if(first)range.setEnd(hit.node,cut-hit.start);else range.setStart(hit.node,cut-hit.start);
            const copy=block.cloneNode(false);copy.append(range.cloneContents());return copy;
        }
        let lo=0,hi=cuts.length-1,best=-1;
        while(lo<=hi){const mid=(lo+hi)>>1,part=fragment(cuts[mid],true);
            if(accept(part)){best=mid;lo=mid+1;}else hi=mid-1;
        }
        if(best<0)return null;
        let cut=cuts[best];
        const boundary=raw.slice(0,cut).search(/\s+\S*$/);
        if(boundary>cut-35&&boundary>0&&/[a-zA-Z0-9]/.test(raw[cut-1]||'')&&/[a-zA-Z0-9]/.test(raw[cut]||''))cut=boundary+1;
        const first=fragment(cut,true),rest=fragment(cut,false);
        if(!first||!rest||!first.textContent.trim()||!rest.textContent.trim())return null;
        rest.classList.add('mm-mag-continuation');return [first,rest];
    }
    // Split tables by body rows, repeating the header for context; split lists
    // by items with stable ordered numbering. Recursively divide nested wrappers.
    function splitBlock(block,slot,accept=node=>testFit(slot,node),depth=0){
        if(depth>12)return null;
        if(block.tagName==='TABLE'){
            const rows=[...block.rows].filter(row=>row.parentElement.tagName!=='THEAD');
            if(rows.length<2)return null;
            function part(start,end){
                const node=block.cloneNode(true),bodyRows=[...node.rows].filter(row=>row.parentElement.tagName!=='THEAD');
                bodyRows.forEach((row,i)=>{if(i<start||i>=end)row.remove();});
                return node;
            }
            let low=1,high=rows.length-1,best=0;
            while(low<=high){const mid=(low+high)>>1;if(accept(part(0,mid))){best=mid;low=mid+1;}else high=mid-1;}
            return best?[part(0,best),part(best,rows.length)]:null;
        }
        if(/^(UL|OL|DIV|BLOCKQUOTE|LI|FIGURE)$/.test(block.tagName)&&block.children.length&&[...block.childNodes].every(n=>n.nodeType===1||!n.textContent.trim())){
            const children=[...block.children];
            const ordered=block.tagName==='OL',start=Number(block.getAttribute('start')||1);
            function part(from,to,replacement=null,continuation=false){
                const node=block.cloneNode(false);
                if(ordered)node.setAttribute('start',String(start+from));
                for(let i=from;i<to;i++)node.append(replacement&&replacement.index===i?replacement.node.cloneNode(true):children[i].cloneNode(true));
                if(continuation)node.classList.add('mm-mag-continuation');
                return node;
            }
            let low=1,high=children.length-1,best=0;
            while(low<=high){const mid=(low+high)>>1;if(accept(part(0,mid))){best=mid;low=mid+1;}else high=mid-1;}
            if(best)return [part(0,best),part(best,children.length,null,true)];
            const sub=splitBlock(children[0],slot,node=>accept(part(0,1,{index:0,node})),depth+1);
            if(sub)return [part(0,1,{index:0,node:sub[0]}),part(0,children.length,{index:0,node:sub[1]},true)];
        }
        return splitTextBlock(block,slot,accept);
    }
    function paginate(blocks,section,measure,pageClass='') {
        const create=()=>{const p=paper(section);if(pageClass)p.page.classList.add(pageClass);return p;};
        const out=[];let current=create(),probe=create();
        measure.replaceChildren(probe.page);
        function finish(){out.push(current.page);current=create();probe.body.replaceChildren();}
        for(const originalBlock of blocks){
            let block=originalBlock;
            while(block){
                const cp=block.cloneNode(true);probe.body.append(cp);
                if(fits(probe.body)){current.body.append(block);break;}
                cp.remove();
                const split=splitBlock(block,probe.body);
                if(split){current.body.append(split[0]);finish();block=split[1];continue;}
                if(current.body.childNodes.length){finish();continue;}
                // A single oversized non-text element remains fully accessible by scrolling.
                probe.body.append(cp);current.body.append(block);finish();break;
            }
        }
        if(current.body.childNodes.length)finish();
        return out;
    }
    function tocPage(entries,part,list) {
        const p=paper('Contents');p.page.classList.add('mm-mag-contents-page','mm-mag-contents-classic');p.page.dataset.contentsPart=String(part);
        const parts=config.title.match(/^(The)\s+(.+)$/i);
        const name=el('div','mm-mag-toc-imprint');
        if(parts)name.append(el('span','mm-mag-toc-imprint-the',parts[1]));
        name.append(el('span','mm-mag-toc-imprint-name',parts?parts[2]:config.title));
        p.body.append(name,el('h2','mm-mag-contents-title','CONTENTS'+(part?' / '+(part+1):'')),el('div','mm-mag-toc-date',text(config.date)||config.issue));
        // A classic text-led index by default; only a deliberately chosen
        // contents illustration is included (no automatic cover duplication).
        const image=artStyle(img(config.contentsImage,'mm-mag-contents-image',''),config.contentsFit,config.contentsPosition);
        if(image&&part===0){image.style.height=config.contentsHeight==='small'?'70px':config.contentsHeight==='large'?'155px':'105px';p.body.append(image);}
        let last=null,links;
        for(const a of entries){
            if(a.team){
                const row=el('div','mm-mag-toc-colophon');
                const link=button('', 'mm-mag-toc-team-link',()=>jump(a.start));link.dataset.targetPage=String(a.start+1);
                link.append(el('span','mm-mag-toc-author',''),el('span','mm-mag-toc-page',String(a.start+1)),el('span','mm-mag-toc-team-title',a.title));
                row.append(link);p.body.append(row);continue;
            }
            if(last!==a.section){
                const row=el('div','mm-mag-toc-group');
                row.append(el('div','mm-mag-toc-category',a.section));links=el('div','mm-mag-toc-articles');row.append(links);p.body.append(row);last=a.section;
            }
            if(a.empty){links.append(el('span','mm-mag-toc-empty','—'));continue;}
            const link=button('', 'mm-mag-toc-link',()=>jump(a.start));link.dataset.targetArticle=a.id;link.dataset.targetPage=String(a.start+1);
            link.append(el('span','mm-mag-toc-author',a.author||''),el('span','mm-mag-toc-page',String(a.start+1)),el('span','mm-mag-toc-title',a.title));links.append(link);
        }
        return p.page;
    }
    // A feature opener uses a full-height left text column and a two-column
    // image above the remaining two columns. Continuations use three equal
    // columns. Each slot is measured in the actual layout, not by word count.
    function paginateArticle(a,measure){
        const blocks=[...bodyBlocks(a),original(a)];
        if(a.excerpt)blocks.unshift(el('p','mm-mag-feature-deck',a.excerpt));
        const contentText=node=>{const copy=node.cloneNode(true);copy.querySelectorAll('thead').forEach(n=>n.remove());return copy.textContent.replace(/\s+/g,'');};
        const expected=blocks.map(contentText).join('');
        const out=[];let first=true,block=blocks.shift(),wideNext=false,part=0;
        while(first||block){
            const p=paper(category(a));p.page.classList.add('mm-mag-feature-page');p.page.dataset.articleId=a.id;p.page.dataset.articlePart=String(part);p.page.dataset.articleTitle=a.title;
            const head=el('div','mm-mag-feature-heading');
            if(first){
                const {prefix,display}=articleHeading(a);
                head.append(el('div','mm-mag-feature-kicker',prefix));
                const h=el('h2','mm-mag-feature-title',display);h.setAttribute('aria-label',display);
                const font=a.design.titleFont==='gupter'?'Gupter':a.design.titleFont==='caslon'?'Libre Caslon Text':'Federo';
                const maxTitle=numberIn(a.design.titlePx,18,54,a.design.titleSize==='small'?21:a.design.titleSize==='large'?32:27);
                h.style.setProperty('--mm-feature-title-size',maxTitle+'px');h.style.setProperty('--mm-feature-title-font',font);h.style.setProperty('--mm-feature-title-weight',font==='Gupter'?'700':'400');
                head.style.textAlign=['left','center','right'].includes(a.design.titleAlign)?a.design.titleAlign:'center';
                h.style.textAlign='inherit';
                head.append(h);
                const by=[a.author,a.date].filter(Boolean).join(' · ');if(by)head.append(el('p','mm-mag-feature-byline',by));
            }else {head.hidden=true;p.page.classList.add('mm-mag-continuation-page');}
            const figurePage=!!block?.dataset.wideFigure;const wide=wideNext||figurePage;wideNext=false;
            const words=(a.excerpt+' '+a.body).trim().split(/\s+/).length;
            const hasPhoto=first&&!wide&&a.layout!=='text'&&!!safeUrl(a.image,true);
            const layout=a.layout==='photo'?'banner':a.layout==='auto'?(words<280?'feature':words<650?'banner':'split'):a.layout;
            const count=wide?1:numberIn(a.design.columns,1,3,first&&layout==='feature'?1:words<280?1:2);
            const gap=numberIn(a.design.columnGap,6,24,12);
            const grid=el('div','mm-mag-feature-grid mm-mag-adaptive-grid mm-mag-fixed-grid');
            const side=hasPhoto&&layout==='split';
            const imageHeight=numberIn(a.design.imagePx,60,320,a.design.imageSize==='small'?110:a.design.imageSize==='large'?235:layout==='feature'?220:155);
            grid.style.setProperty('--mm-columns',String(count));
            grid.style.setProperty('--mm-body-size',numberIn(a.design.bodyPx,7,15,a.design.bodySize==='large'?10.4:a.design.bodySize==='small'?8.2:count===1?10:9)+'px');
            grid.style.setProperty('--mm-leading',String(numberIn(a.design.leading,1.15,1.9,1.46)));
            grid.style.gap=gap+'px';
            if(hasPhoto){
                grid.classList.add('adaptive-photo',side?'adaptive-split':'adaptive-banner');
                const image=artStyle(img(a.image,'mm-mag-feature-image',a.title),a.design.imageFit,a.design.imagePosition);
                if(image)grid.append(image);
            }
            const slots=Array.from({length:count},(_,i)=>{const slot=el('div','mm-mag-feature-column col-'+(i+1));grid.append(slot);return slot;});
            // Freeze paper and column geometry before adding any text.
            if(first)p.body.append(head);p.body.append(grid);measure.replaceChildren(p.page);
            const bodyHeight=p.body.clientHeight;
            if(bodyHeight<100||p.body.clientWidth<100){p.page.remove();throw Error('Magazine pagination measurement unavailable: check Studio canvas styles.');}
            if(first){const title=head.querySelector('.mm-mag-feature-title');if(!a.design.titlePx){let size=parseFloat(title.style.getPropertyValue('--mm-feature-title-size'));const limit=Math.min(bodyHeight*.32,125);while(head.offsetHeight>limit&&size>18){size--;title.style.setProperty('--mm-feature-title-size',size+'px');}}}
            head.style.maxHeight='none';head.style.overflow='visible';
            const height=Math.max(32,Math.floor(bodyHeight-(first?head.offsetHeight:0)));
            const width=p.body.clientWidth;
            const picHeight=hasPhoto&&!side?Math.min(imageHeight,Math.max(36,height-gap-55)):0;
            const colHeight=height-(picHeight?picHeight+gap:0);
            const sideWidth=side?Math.round(width*numberIn(a.design.imageWidth,20,55,a.design.imageSize==='small'?24:a.design.imageSize==='large'?42:32)/100):0;
            const textWidth=Math.max(20,Math.floor((width-sideWidth-gap*(count-1+(side?1:0)))/count));
            grid.style.height=height+'px';
            grid.style.gridTemplateRows=picHeight?picHeight+'px '+colHeight+'px':height+'px';
            grid.style.gridTemplateColumns=(side?sideWidth+'px ':'')+Array(count).fill(textWidth+'px').join(' ');
            const art=grid.querySelector('.mm-mag-feature-image');
            if(art){art.style.height=(side?Math.min(height,imageHeight):picHeight)+'px';art.style.maxHeight='none';}
            for(const slot of slots){slot.style.height=colHeight+'px';slot.style.maxHeight=colHeight+'px';slot.style.width=textWidth+'px';}
            // Strict column-major reading order, including the last page.
            // Never balance or shorten a column just to occupy another one.
            const remaining=[block,...blocks].filter(Boolean);
            function pack(queue,capacity){
                for(const slot of slots){slot.replaceChildren();slot.classList.remove('mm-mag-overflow');slot.style.height=capacity+'px';slot.style.maxHeight=capacity+'px';}
                let next=queue.shift(),moved=false;
                for(const slot of slots){
                    while(next){
                        if(next.dataset.wideFigure&&!figurePage)break;
                        if(figurePage&&moved)break;
                        slot.append(next);
                        if(fits(slot)){moved=true;next=queue.shift();if(figurePage)break;continue;}
                        next.remove();
                        const split=splitBlock(next,slot);
                        if(split){slot.append(split[0]);moved=true;next=split[1];break;}
                        if(wide&&!slot.childNodes.length){slot.append(next);slot.classList.add('mm-mag-overflow');moved=true;next=queue.shift();}
                        break;
                    }
                    if(!next||figurePage)break;
                }
                return {next,queue,moved};
            }
            if(figurePage){grid.classList.add('mm-mag-wide-figure-grid');const image=block.tagName==='IMG'?block:block.querySelector('img');if(image){image.style.maxHeight=Math.max(60,colHeight-45)+'px';image.style.setProperty('--mm-inline-width','100%');}}
            const result=pack(remaining,colHeight);
            block=result.next;blocks.splice(0,blocks.length,...result.queue);const advanced=result.moved;
            if(advanced||first||!block){out.push(p.page);part++;}
            if(block&&!advanced)wideNext=true;
            p.page.remove();first=false;
        }
        const actual=out.flatMap(p=>[...p.querySelectorAll('.mm-mag-feature-column')]).map(contentText).join('');
        paginationAudit.push({id:a.id,title:a.title,pages:out.length,sourceChars:expected.length,renderedChars:actual.length,complete:expected===actual});
        return out;
    }
    function teamBlocks(){
        const title=text(config.teamTitle)||'Editorial Team';
        const imprint=el('div','mm-mag-team-imprint',config.title);const blocks=[imprint,el('h2','mm-mag-team-title',title)];
        for(const member of Array.isArray(config.editorialTeam)?config.editorialTeam:[]){
            if(!text(member?.name).trim())continue;
            const item=el('div','mm-mag-team-member');
            if(member.role)item.append(el('div','mm-mag-team-role',member.role));
            item.append(el('div','mm-mag-team-name',member.name));
            if(member.affiliation)item.append(el('div','mm-mag-team-affiliation',member.affiliation));
            blocks.push(item);
        }
        return blocks;
    }

function sanitizeNoteHTML(value){
 const doc=new DOMParser().parseFromString(typeof value==='string'?value:'','text/html'),root=document.createElement('div');
 const allowed=new Set(['P','DIV','SPAN','STRONG','B','EM','I','U','BR','UL','OL','LI','BLOCKQUOTE','H1','H2','H3','H4','FONT']);
 const fonts=['Libre Caslon Text','Gupter','Inter','Federo','Bodoni Moda'];
 function clean(node){
  if(node.nodeType===3)return document.createTextNode(node.nodeValue);
  if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','IMG','VIDEO','AUDIO','FORM','INPUT','LINK','META','TEMPLATE'].includes(node.tagName))return null;
  const tag=node.tagName,e=allowed.has(tag)?document.createElement(tag==='FONT'?'span':tag.toLowerCase()):document.createDocumentFragment();
  if(e.nodeType===1){
   const style=node.style,align=style.textAlign||node.getAttribute('align')||node.getAttribute('data-align');
   if(['left','center','right','justify'].includes(align))e.style.textAlign=align;
   const family=(style.fontFamily||node.getAttribute('face')||'').split(',')[0].trim().replace(/["']/g,'');
   if(fonts.includes(family))e.style.fontFamily='"'+family+'"';
   const legacySize=Number(node.getAttribute('size')),fontSize=style.fontSize;
   const size=fontSize&&/^\d+(\.\d+)?px$/.test(fontSize)?parseFloat(fontSize):tag==='FONT'&&legacySize>=1&&legacySize<=7?[9,10,12,14,16,18,20][legacySize-1]:null;
   if(size!==null&&size>=9&&size<=24)e.style.fontSize=size+'px';
   if(['bold','bolder','700','800','900','600','normal','400','lighter'].includes(style.fontWeight))e.style.fontWeight=['bold','bolder','700','800','900','600'].includes(style.fontWeight)?'700':'400';
   if(['italic','normal'].includes(style.fontStyle))e.style.fontStyle=style.fontStyle;
   if(['underline','none'].includes(style.textDecorationLine))e.style.textDecorationLine=style.textDecorationLine;
  }
  for(const child of node.childNodes){const safe=clean(child);if(safe)e.append(safe);}
  return e;
 }
 for(const child of doc.body.childNodes){const safe=clean(child);if(safe)root.append(safe);}
 return root;
}

    function noteBlocks(kind){
        const isClosing=kind==='closing',d=(isClosing?config.closingDesign:config.editorialDesign)||{},source=isClosing?text(config.teamNote):loc(config.editorial);
        if(!source.trim())return [];
        const fonts={caslon:'Libre Caslon Text',gupter:'Gupter',inter:'Inter',federo:'Federo',bodoni:'Bodoni Moda'};
        const apply=(node,heading=false)=>{
            node.classList.add('mm-mag-note-block');node.style.setProperty('--mm-note-font',fonts[heading?d.headingFont:d.font]||(heading?'Federo':'Libre Caslon Text'));
            node.style.setProperty('--mm-note-size',numberIn(heading?d.headingSize:d.size,heading?15:9,heading?42:20,heading?25:13)+'px');
            node.style.setProperty('--mm-note-leading',String(numberIn(d.leading,1.2,2,1.55)));
            node.style.setProperty('--mm-note-align',heading?(d.headingAlign||'center'):(d.align||'left'));
            node.style.setProperty('--mm-note-weight',heading?(d.headingBold?'700':'400'):(d.bold?'700':'400'));
            node.style.setProperty('--mm-note-italic',heading?(d.headingItalic?'italic':'normal'):(d.italic?'italic':'normal'));
            node.style.setProperty('--mm-note-width',numberIn(d.width,60,100,88)+'%');
            if(heading)node.classList.add('mm-mag-note-heading');
            return node;
        };
        const title=typeof d.title==='string'?d.title:(isClosing?'Closing Note':'From the Editor');
        const rich=(isClosing?config.closingFormat:config.editorialFormat)==='rich';
        // Browser editing commands can emit bare text, inline bold/italic nodes,
        // and block paragraphs as siblings. Keep inline runs in one paragraph
        // so a formatting tag never becomes a full-width block or loses weight.
        let raw;
        if(rich){
            raw=[];let paragraph=null;
            for(const node of [...sanitizeNoteHTML(source).childNodes]){
                if(node.nodeType===1&&/^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE)$/.test(node.tagName)){paragraph=null;raw.push(node);continue;}
                if(!paragraph){if(node.nodeType===3&&!node.textContent.trim())continue;paragraph=el('p');raw.push(paragraph);}
                paragraph.append(node);
            }
        }else raw=markdown(source,true);
        const blocks=raw.map(n=>{const inline={fontFamily:n.style.fontFamily,fontSize:n.style.fontSize,fontWeight:n.style.fontWeight,fontStyle:n.style.fontStyle};apply(n);if(inline.fontFamily)n.style.setProperty('--mm-note-font',inline.fontFamily);if(inline.fontSize)n.style.setProperty('--mm-note-size',inline.fontSize);if(inline.fontWeight)n.style.setProperty('--mm-note-weight',inline.fontWeight);if(inline.fontStyle)n.style.setProperty('--mm-note-italic',inline.fontStyle);return n;});
        if(title.trim())blocks.unshift(apply(el('h2','',title),true));
        return blocks;
    }
    function rebuild(list) {
        const anchor=pages[index]?.dataset.articleId,anchorPart=Number(pages[index]?.dataset.articlePart||0);
        paginationAudit=[];
        const measure=el('div','mm-mag-measure');measure.setAttribute('aria-hidden','true');measure.style.setProperty('display','block','important');document.body.append(measure);
        const contents=[], interior=[];
        const editor=loc(config.editorial);
        function add(title,blocks,section){
            contents.push({title,section,offset:interior.length,start:interior.length+2});
            interior.push(...paginate(blocks,section,measure));
        }
        if(editor){const notes=paginate(noteBlocks('editor'),'Editor’s Note',measure,'mm-mag-note-page');notes.forEach(p=>{p.dataset.note='editor';p.dataset.pageTitle='Editor’s Note';});interior.push(...notes);}
        list.forEach(a=>{contents.push({id:a.id,title:a.title,author:a.author,section:category(a),offset:interior.length,start:interior.length+2});interior.push(...paginateArticle(a,measure));});
        const rows=sections.flatMap(section=>{const items=contents.filter(a=>a.section===section);return items.length?items:[{section,empty:true,title:'',start:0}];});
        const team=paginate(teamBlocks(),'Editorial Team',measure,'mm-mag-team-page');
        team.forEach(p=>{p.classList.add('mm-mag-team-page');p.dataset.pageTitle=text(config.teamTitle)||'Editorial Team';});
        const closing=paginate(noteBlocks('closing'),'Closing Note',measure,'mm-mag-note-page');closing.forEach(p=>{p.dataset.note='closing';p.dataset.pageTitle='Closing Note';});
        const teamEntry={team:true,title:text(config.teamTitle)||'Editorial Team',offset:interior.length,start:999};rows.push(teamEntry);
        const groups=[];let group=[];
        // Reserve enough digits during measurement, then assign actual folios.
        for(const row of rows){if(!row.empty)row.start=999;const candidate=[...group,row],test=tocPage(candidate,groups.length,list);measure.replaceChildren(test);const body=test.querySelector('.mm-mag-body');if(group.length&&!fits(body)){groups.push(group);group=[row];}else group=candidate;}
        if(group.length||!groups.length)groups.push(group);
        for(const entry of contents)entry.start=1+groups.length+entry.offset;
        teamEntry.start=1+groups.length+teamEntry.offset;
        measure.remove();
        pages=[cover(false,list),...groups.map((g,i)=>tocPage(g,i,list)),...interior,...team,...closing];
        pages.forEach((p,i)=>{const n=p.querySelector('.mm-mag-num');if(n)n.textContent=String(i+1).padStart(2,'0');});
        if(anchor){const matching=pages.map((p,i)=>p.dataset.articleId===anchor?i:-1).filter(i=>i>=0);if(matching.length)index=matching[Math.min(anchorPart,matching.length-1)];}
        index=Math.min(index,pages.length-1);show(false);
    }
    function single(){return window.matchMedia('(max-width: 700px)').matches;}
    function groupStart(i){return single()||i===0?i:i%2===0?i-1:i;}
    function jump(i,animate=true){
        if(!pages.length)return;index=Math.max(0,Math.min(pages.length-1,Math.trunc(Number(i)||0)));readMode=false;show(animate);
    }
    function refreshPanel(){
        const panel=$('mm-mag-panel'),results=$('mm-mag-panel-results');if(!panel||!results)return;
        panel.hidden=!panelMode||readMode;
        $('mm-mag-thumbnails')?.setAttribute('aria-expanded',String(panelMode==='thumbs'&&!readMode));
        $('mm-mag-search-toggle')?.setAttribute('aria-expanded',String(panelMode==='search'&&!readMode));
        if(panel.hidden)return;
        $('mm-mag-panel-title').textContent=panelMode==='search'?'Search this edition':'Page thumbnails';
        $('mm-mag-search').hidden=panelMode!=='search';
        results.replaceChildren();
        const q=pageQuery.trim().toLocaleLowerCase();
        let count=0;
        for(let i=0;i<pages.length;i++){
            const p=pages[i],body=(p.querySelector('.mm-mag-body')?.textContent||p.textContent||'')+' '+pageLabel(p,i);
            if(panelMode==='search'&&(!q||!body.toLocaleLowerCase().includes(q)))continue;
            const b=button('', 'mm-mag-page-tile',()=>jump(i));
            b.setAttribute('aria-label','Go to page '+(i+1));b.setAttribute('aria-current',String(i===index||(!single()&&index!==0&&i===index+1)));
            const miniature=el('span','mm-mag-tile-paper'+(i===0?' is-cover':''));
            if(i===0){miniature.style.background=config.accent;const art=p.querySelector('.mm-mag-cover-art');if(art){const im=img(art.getAttribute('src'),'mm-mag-tile-cover-art','');if(im)miniature.append(im);}miniature.append(el('span','mm-mag-tile-heading',config.title),el('span','mm-mag-tile-line',config.issue));}
            else {
                miniature.append(el('span','mm-mag-tile-heading',pageLabel(p,i)));
                const image=p.querySelector('.mm-mag-body img');if(image){const im=img(image.getAttribute('src'),'mm-mag-tile-image','');if(im)miniature.append(im);}
                const lines=el('span','mm-mag-tile-text');lines.textContent=body;miniature.append(lines);
            }
            const caption=el('span','mm-mag-tile-caption',String(i+1).padStart(2,'0'));
            b.append(miniature,caption);results.append(b);count++;
        }
        if(!count)results.append(el('p','mm-mag-panel-empty',panelMode==='search'&&!q?'Enter a word to find pages.':'No matching pages.'));
    }
    function show(animate, direction=1) {
        const stage=$('mm-mag-stage'),spread=$('mm-mag-spread'),reading=$('mm-mag-reading');
        if(!stage||!spread||!pages.length)return;
        stage.hidden=readMode;reading.hidden=!readMode;
        $('mm-mag-reading-toggle').textContent=readMode?'Magazine view':'Reading view';
        for(const id of ['mm-mag-prev','mm-mag-next','mm-mag-contents'])$(id).hidden=readMode;
        $('mm-mag-page-count').hidden=readMode;
        for(const id of ['mm-mag-thumbnails','mm-mag-search-toggle','mm-mag-page-jump','mm-mag-zoom-out','mm-mag-zoom-in','mm-mag-zoom-reset']){const control=$(id);if(control)control.hidden=readMode;}
        if(readMode){refreshPanel();return;}
        index=groupStart(Math.max(0,Math.min(pages.length-1,index)));
        const group=pages.slice(index,index===0||single()?index+1:index+2);
        spread.replaceChildren(...group);
        spread.classList.remove('mm-mag-turn','mm-mag-turn-back');if(animate){void spread.offsetWidth;spread.classList.add('mm-mag-turn');if(direction<0)spread.classList.add('mm-mag-turn-back');}
        const end=index+group.length;
        $('mm-mag-page-count').textContent=(index+1)+(group.length>1?'–'+end:'')+' / '+pages.length;
        $('mm-mag-prev').disabled=index===0;$('mm-mag-next').disabled=end>=pages.length;
        if($('mm-mag-page-jump')){$('mm-mag-page-jump').max=pages.length;$('mm-mag-page-jump').value=index+1;}
        if($('mm-mag-zoom-reset'))$('mm-mag-zoom-reset').textContent=Math.round(zoom*100)+'%';
        refreshPanel();fit();
    }
    function fit(){
        const stage=$('mm-mag-stage'),spread=$('mm-mag-spread');if(!stage||!spread||stage.hidden||!spread.children.length||!stage.clientWidth)return;
        const styles=getComputedStyle(stage),available=stage.clientWidth-parseFloat(styles.paddingLeft)-parseFloat(styles.paddingRight);
        const pageWidth=spread.firstElementChild.offsetWidth||420,pageHeight=spread.firstElementChild.offsetHeight||594,w=pageWidth*spread.children.length,scale=Math.min(1,available/w)*zoom;
        spread.style.transform='scale('+scale+')';spread.style.marginLeft=Math.max(0,(available-w*scale)/2)+'px';
        spread.style.marginRight='0';stage.style.height=(pageHeight*scale+parseFloat(styles.paddingTop)+parseFloat(styles.paddingBottom))+'px';
        stage.classList.toggle('mm-mag-zoomed',zoom>1);if(zoom===1)stage.scrollLeft=0;
    }
    function renderReading(list){
        const root=$('mm-mag-reading');root.replaceChildren();
        if(loc(config.editorial)){const a=el('article','mm-mag-reading-article mm-mag-note-page');a.append(...noteBlocks('editor'));root.append(a);}
        list.forEach(item=>{const a=el('article','mm-mag-reading-article');a.append(...articleBlocks(item));root.append(a);});
        {const team=el('article','mm-mag-reading-article mm-mag-team-page');team.append(...teamBlocks());root.append(team);}
        if(text(config.teamNote).trim()){const note=el('article','mm-mag-reading-article mm-mag-note-page');note.append(...noteBlocks('closing'));root.append(note);}
        if(!root.children.length)root.append(el('p','','No contributions available yet.'));
    }
    function render() {
        queued=false;const root=$('view-magazine');if(!root)return;
        const list=collection();
        root.lang='en';$('home-magazine-section').lang='en';
        root.style.setProperty('--mm-mag-accent',config.accent);$('home-magazine-section').style.setProperty('--mm-mag-accent',config.accent);
        renderHome(list);
        $('mm-mag-title').textContent=config.title;
        if(!root.classList.contains('active'))return;
        const sig=JSON.stringify([config,list]);
        if(sig!==revision||!pages.length){revision=sig;renderReading(list);rebuild(list);}
        else show(false);
    }
    function sync(){if(!queued){queued=true;queueMicrotask(render);}}
    function init(){
        $('mm-mag-prev').addEventListener('click',()=>{index=Math.max(0,index-(single()||index===1?1:2));show(true,-1);});
        $('mm-mag-next').addEventListener('click',()=>{index=Math.min(pages.length-1,index+(single()||index===0?1:2));show(true);});
        $('mm-mag-contents').addEventListener('click',()=>{index=1;show(true);});
        $('mm-mag-reading-toggle').addEventListener('click',()=>{readMode=!readMode;show(false);});
        $('mm-mag-print')?.addEventListener('click',()=>window.print());
        function togglePanel(mode){panelMode=panelMode===mode?'':mode;refreshPanel();if(panelMode==='search')$('mm-mag-search')?.focus();}
        $('mm-mag-thumbnails')?.addEventListener('click',()=>togglePanel('thumbs'));
        $('mm-mag-search-toggle')?.addEventListener('click',()=>togglePanel('search'));
        $('mm-mag-panel-close')?.addEventListener('click',()=>{panelMode='';refreshPanel();});
        $('mm-mag-search')?.addEventListener('input',e=>{pageQuery=e.target.value;refreshPanel();});
        $('mm-mag-page-jump')?.addEventListener('change',e=>jump(Number(e.target.value)-1));
        function changeZoom(value){zoom=Math.max(1,Math.min(2,value));show(false);}
        $('mm-mag-zoom-out')?.addEventListener('click',()=>changeZoom(zoom-.25));
        $('mm-mag-zoom-in')?.addEventListener('click',()=>changeZoom(zoom+.25));
        $('mm-mag-zoom-reset')?.addEventListener('click',()=>changeZoom(1));
        const full=$('mm-mag-fullscreen'),reader=$('view-magazine')?.querySelector('.mm-mag-reader');
        if(full&&reader){
            full.addEventListener('click',async()=>{
                try{if(document.fullscreenElement===reader)await document.exitFullscreen();else if(reader.requestFullscreen)await reader.requestFullscreen();else reader.classList.toggle('mm-mag-expanded');}
                catch(e){reader.classList.toggle('mm-mag-expanded');}show(false);
            });
            document.addEventListener('fullscreenchange',()=>{if($('view-magazine').classList.contains('active'))show(false);});
            document.addEventListener('keydown',e=>{if(e.key==='Escape'&&reader.classList.contains('mm-mag-expanded')){reader.classList.remove('mm-mag-expanded');show(false);}});
        }
        let touch=null;
        $('mm-mag-stage').addEventListener('touchstart',e=>{if(e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};else touch=null;},{passive:true});
        $('mm-mag-stage').addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;touch=null;if(zoom===1&&Math.abs(dx)>55&&Math.abs(dx)>1.5*Math.abs(dy))$(dx<0?'mm-mag-next':'mm-mag-prev').click();},{passive:true});
        $('mm-mag-stage').addEventListener('keydown',e=>{if(e.target!==$('mm-mag-stage'))return;if(e.key==='ArrowLeft'){e.preventDefault();$('mm-mag-prev').click();}if(e.key==='ArrowRight'){e.preventDefault();$('mm-mag-next').click();}});
        window.addEventListener('resize',()=>{if($('view-magazine').classList.contains('active'))show(false);});
        if(document.fonts?.ready){
            Promise.allSettled([document.fonts.load('400 9px "Gupter"'),document.fonts.load('700 50px "Gupter"'),document.fonts.load('600 50px "Bodoni Moda"'),document.fonts.load('400 60px "Federo"'),document.fonts.load('400 12px "Libre Caslon Text"'),document.fonts.load('700 24px "Inter"')]).then(()=>{revision='';sync();});
        }
        sync();
        // Local editorial config is the offline/fallback source.
        fetch('assets/magazine.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(async c=>{
            if(c)config=normalize(c);sync();
            // Optional published JSON configuration. No management credentials.
            if(typeof SPACE_ID==='undefined'||typeof ACCESS_TOKEN==='undefined')return;
            try{
                const url='https://cdn.contentful.com/spaces/'+encodeURIComponent(SPACE_ID)+'/environments/master/entries?content_type=magazineSettings&order=-sys.updatedAt&limit=1&access_token='+encodeURIComponent(ACCESS_TOKEN);
                const r=await fetch(url);if(!r.ok)return;
                const data=await r.json(),c=data.items?.[0]?.fields?.configuration;
                if(c&&typeof c==='object'){config=normalize({...config,...c});settingsSource='contentful';sync();}
            }catch(e){/* Optional CMS model is not required. */}
        }).finally(()=>{settingsReady=true;});
        if(studioMode)document.body.classList.add('mm-mag-studio-preview');
        if(previewMode&&typeof navigateTo==='function')navigateTo('view-magazine',false);
    }
    window.mmMagazine={version:readerVersion,sync,open(){sync();},...(previewMode?{
        editorState(){return {ready:settingsReady,settingsSource,config:JSON.parse(JSON.stringify(config)),entries:collection({...defaults,includeVoices:true}).map(a=>{const {id,title,category,author,excerpt,image}=a;const inlineImages=imageMetadata(a);return {id,title,category,author,excerpt,image,inlineImages};})};},
        previewSettings(value){if(!settingsReady)return false;config=normalize(value);revision='';sync();return true;},
        previewAudit(){return paginationAudit.map(x=>({...x}));},
        previewContentsAudit(){const toc=pages.filter(p=>p.classList.contains('mm-mag-contents-page')),links=toc.flatMap(p=>[...p.querySelectorAll('.mm-mag-toc-link')]),credits=toc.flatMap(p=>[...p.querySelectorAll('.mm-mag-toc-team-link')]);const expected=pages.filter(p=>p.dataset.articleId&&p.dataset.articlePart==='0'),teamPage=pages.findIndex(p=>p.classList.contains('mm-mag-team-page'))+1;const teamCorrect=credits.length===1&&teamPage>0&&Number(credits[0].dataset.targetPage)===teamPage&&credits[0].querySelector('.mm-mag-toc-page')?.textContent===String(teamPage);return {pages:toc.length,entries:links.length,expected:expected.length,teamPage,teamCorrect,correct:teamCorrect&&links.length===expected.length&&new Set(links.map(x=>x.dataset.targetArticle)).size===expected.length&&links.every(x=>{const target=pages[Number(x.dataset.targetPage)-1];return target?.dataset.articleId===x.dataset.targetArticle&&target?.dataset.articlePart==='0'&&!!x.querySelector('.mm-mag-toc-title')?.textContent.trim()&&x.querySelector('.mm-mag-toc-page')?.textContent===x.dataset.targetPage;})};},

        previewPages(){return pages.map((p,i)=>({number:i+1,title:pageLabel(p,i)+(Number(p.dataset.articlePart)>0?' · continued '+(Number(p.dataset.articlePart)+1):''),articleId:p.dataset.articleId||'',active:i===index||(!single()&&index>0&&i===index+1)}));},
        previewJump(i){jump(i);},
        previewInlineImage(id,imageIndex){const i=pages.findIndex(p=>p.dataset.articleId===id&&[...p.querySelectorAll('img[data-inline-image]')].some(n=>n.dataset.inlineImage===String(imageIndex)));if(i>=0)jump(i,false);return i>=0;},
        noteEditorHTML(value,format){const root=el('div');if(format==='rich')return sanitizeNoteHTML(value).innerHTML;root.append(...markdown(value,true));return sanitizeNoteHTML(root.innerHTML).innerHTML;},
        previewNote(kind){const i=pages.findIndex(p=>p.dataset.note===kind);if(i>=0)jump(i,false);return i>=0;},
        previewTeam(){const i=pages.findIndex(p=>p.classList.contains('mm-mag-team-page'));if(i>=0)jump(i,false);return i>=0;},
        previewArticle(id){const i=pages.findIndex(p=>p.dataset.articleId===id);if(i>=0)jump(i,false);return i>=0;},
        previewZoom(value){zoom=Math.max(1,Math.min(2,Number(value)||1));show(false);}
    }:{})};
    init();
})();
