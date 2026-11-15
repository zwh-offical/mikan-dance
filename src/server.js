const featuredTemplates = new Map([
  [0,["宅舞 · 比心问候","S001 S002 S003 S004 S005 S006",120]],
  [1,["宅舞 · 猫爪弹跳","S001 DANCE1 S022 S038 DANCE2 A6",126]],
  [2,["宅舞 · 左右招手","S002 S021 DANCE1 S037 DANCE2 A21",112]],
  [33,["K-pop · 推掌重拍","S007 S008 S009 S010 S011 S012",120]],
  [34,["K-pop · 滚拳开掌","S008 S027 S043 S010 S011 END1",108]],
  [35,["K-pop · 斜击回正","S007 S028 S044 S010 S029 END2",132]],
  [65,["古风 · 展袖归中","S013 S014 S015 S016 S017 S018",120]],
  [66,["古风 · 翻掌托月","S013 S014 S017 S032 S049 END3",90]],
  [67,["古风 · 拢袖回望","S013 S034 S050 S016 S047 END4",96]]
]);

function getTemplate(choice) {
  const preset = featuredTemplates.get(choice);
  if (!preset) return null;
  const [name, ids, bpm] = preset;
  const sequence = ids.split(' ').map(id => ({id, beats:byId.get(id).beats}));
  const target = sequence.reduce((seconds, action) => seconds + action.beats * 60 / bpm, 0);
  const music = choice < 33 ? '日系电子流行' : choice < 65 ? 'K-pop 舞曲' : '古风国乐';
  const camera = choice >= 33 && choice < 65 ? 'follow' : 'fixed';
  return {name, sequence, target, bpm, music, camera};
}
const byId=new Map(DATA.map(d=>[d.id,d]));
const MUSIC_PRESETS={'明亮流行':'Bright pop music with a clear rhythmic pulse.','K-pop 舞曲':'K-pop dance production with punchy drums and crisp electronic accents.','日系电子流行':'Japanese electronic pop with playful synth melodies.','古风国乐':'Chinese-inspired instrumental music with plucked strings and flowing melodic phrases.','嘻哈律动':'Hip-hop instrumental with a grounded groove and clear kick and snare.','轻柔氛围':'Soft atmospheric instrumental with a gentle, steady pulse.'};


function validate(s){if(!s||!Array.isArray(s.sequence)||s.sequence.length>200||!Number.isFinite(s.bpm)||s.bpm<40||s.bpm>220||!Number.isFinite(s.target)||s.target<0||s.target>120)throw Error('项目参数不合法');for(const x of s.sequence)if(!byId.get(x.id)?.ready||!Number.isFinite(x.beats)||x.beats<.5||x.beats>64||x.beats*2%1)throw Error('包含未知动作或不合法拍数');const music=['明亮流行','K-pop 舞曲','日系电子流行','古风国乐','嘻哈律动','轻柔氛围','自定义'].includes(s.music)?s.music:'明亮流行';return {version:2,sequence:s.sequence.map(x=>({id:x.id,beats:x.beats})),bpm:s.bpm,target:s.target,camera:['follow','custom'].includes(s.camera)?s.camera:'fixed',customCamera:typeof s.customCamera==='string'?s.customCamera.slice(0,120):'',music,customMusic:typeof s.customMusic==='string'?s.customMusic:''}}
function engine(input){let state=input;
function norm(s){return s.replace(/[\s、，,。；;:：()（）\-]/g,'').replace(/双手垂于体侧/g,'双手体侧').replace(/双臂自然下垂/g,'双手体侧')}
function resolveEntry(d){const m=d.entry.match(/^([A-Z]\d+)\s*出态$/);return m&&byId.has(m[1])?byId.get(m[1]).exit:d.entry}
function edge(a,b){if(!a||!b)return '';if(a.id===b.id)return '相邻动作重复';const out=a.exit,entry=resolveEntry(b);if(!out||!entry)return '起止姿态信息不足';if(norm(out)===norm(entry))return '';const standing=!/跪|坐|卧|趴|撑地|躺|地面|空中/.test(out);if(standing&&/^(任意|任一)(站姿|手位)?$/.test(entry.trim())&&b.type!=='地面')return '';return '前一动作末姿与下一动作入态不匹配'}
function sequenceConflicts(seq){const problems=[];for(let i=1;i<seq.length;i++){const reason=edge(byId.get(seq[i-1].id),byId.get(seq[i].id));if(reason)problems.push({i,reason})}return problems}
function insertionReason(d,index=state.sequence.length,replacing=null){if(!d.ready)return d.reason;if(state.sequence.length>=200&&replacing===null)return '动作数量已达上限';const prev=byId.get(state.sequence[index-1]?.id),next=byId.get(state.sequence[index+(replacing===null?0:1)]?.id);const first=edge(prev,d);if(first)return '与前一动作冲突：'+first;const second=edge(d,next);return second?'与后一动作冲突：'+second:''}
function plan(){let time=0,rows=[],issues=[];state.sequence.forEach(x=>{const d=byId.get(x.id),start=time;time+=x.beats*60/state.bpm;rows.push({...d,start,end:time,beats:x.beats});if(x.beats<d.beats)issues.push(d.id+' 拍数少于建议 '+d.beats+' 拍')});sequenceConflicts(state.sequence).forEach(c=>issues.push('第 '+c.i+' → '+(c.i+1)+' 个动作：'+c.reason));if(!rows.length)issues.push('请先添加动作');if(time>state.target+.001)issues.push('动作超出目标 '+(time-state.target).toFixed(2)+' 秒');const remain=state.target-time,hold=remain>.001&&rows.length&&rows.at(-1).stable;if(remain>.001&&rows.length&&!hold)issues.push('末姿不适合定格补时，可点击自动优化');return{rows,time,hold,remain,issues}}
function bridge(a,b){const pool=DATA.filter(d=>d.ready&&d.id!==a.id&&d.id!==b.id);for(const d of pool)if(!edge(a,d)&&!edge(d,b))return[d];for(const d of pool.filter(d=>!edge(a,d)))for(const e of pool)if(!edge(d,e)&&!edge(e,b))return[d,e];return null}
function cameraInstruction(state) {
  if(state.camera==='follow') return 'Camera tracks laterally at constant distance.';
  if(state.camera!=='custom') return 'Locked-off camera throughout.';
  return state.customCamera;
}
function makePrompt(p){const music=state.music==='自定义'?state.customMusic:MUSIC_PRESETS[state.music];return `One adult solo dancer, consistent identity and outfit, neutral studio background. Full body including hands and feet stays visible. One continuous take, no cuts, no extra people. Tempo ${state.bpm} BPM; duration ${state.target} seconds. Beat grid is a choreography plan, not audio-verified.\nCAMERA: ${cameraInstruction(state)}\n\n`+p.rows.map(r=>`${r.start.toFixed(3)}–${r.end.toFixed(3)}s (${r.beats} beats): ${(typeof r.en === "string" && r.en) || ("Perform “"+r.name+"” with controlled recovery.")} Carry the ending weight and momentum into the next movement without a pause unless specified. Camera maintains full-body framing during the same time interval.`).join('\n')+(p.hold?`\n${p.time.toFixed(3)}–${state.target.toFixed(3)}s: Keep the final balanced pose with natural breathing; no additional gesture. Camera holds the same framing.`:'')+'\n\nNatural weight transfer, believable inertia, continuous motion and clean recovery. No teleportation, wardrobe changes, body morphing, duplicated limbs or abrupt framing changes.\n\nMUSIC STYLE:\n'+music}
state=validate(state);if(state.customMusic.length>120)throw Error('自定义音乐最多 120 字符');
function publicSummary(action){return [action.style,action.type].filter(Boolean).join(' · ')}
const englishMoveLabels = {
  PH0X0: 'Diagonal step and heart',
  PH0X1: 'Rebound foot switch',
  PH0X2: 'Cross-step and head tilt',
  PH1X0: 'Low cat-paw bounce',
  PH1X1: 'Sideways rebound hop',
  PH1X2: 'Close step and high cat paw',
  PH2X0: 'Knee dip and low sweep',
  PH2X1: 'Reverse side step and wave',
  PH2X2: 'Forward toe tap and glance back',
  PH33X0: 'Glide and draw palms back',
  PH33X1: 'Reverse step with double palm push',
  PH33X2: 'Step back and hit the shoulder',
  PH34X0: 'Side drag with rolling fists',
  PH34X1: 'Low direction change',
  PH34X2: 'Rise and press on the beat',
  PH35X0: 'Cross-step forward',
  PH35X1: 'Push off and strike diagonally',
  PH35X2: 'Face front and retract fist',
  PH65X0: 'Sink and gather sleeves',
  PH65X1: 'Shift weight and spread sleeves',
  PH65X2: 'Close feet and lower sleeves',
  PH66X0: 'Diagonal advance and low brush',
  PH66X1: 'Push up and lift the moon',
  PH66X2: 'Lower and glance sideways',
  PH67X0: 'Turn away and gather sleeves',
  PH67X1: 'Turn back and sweep arms open',
  PH67X2: 'Cross-step and look back',"A1":"Pigeon-toed knee bounce","A5":"Salute and head tilt","A6":"High V and toe-rise finish","A21":"Crossed feet and hands behind back","S001":"Light bounce opening","S002":"Side tap and close","S003":"Small heart at chest","S004":"Side-to-side weight shift","S005":"Cheek-side wave","S006":"Feet together and smile"};
function moveDisplayName(move, locale) {
  if (locale !== "en") return move.name;
  const phrase = (typeof move.en === "string" ? move.en : "").trim().split(/(?<=[.!?])\s+|,|;/)[0];
  return englishMoveLabels[move.id] || (phrase ? phrase[0].toUpperCase()+phrase.slice(1) : "Move "+move.id);
}
function analyze(autoTarget, locale){if(autoTarget){const duration=state.sequence.reduce((sum,action)=>sum+action.beats,0)*60/state.bpm;state.target=duration;}const p=plan();return {target:state.target,plan:{time:p.time,remain:p.remain,hold:p.hold,issues:p.issues.slice(0,1).map(issue=>issue.includes(' → ')?'请调整动作衔接':issue),rows:p.rows.map(r=>({id:r.id,name:moveDisplayName(r,locale),beats:r.beats,minBeats:byId.get(r.id).beats,start:r.start,end:r.end}))},firstConflict:sequenceConflicts(state.sequence)[0]?.i??null}}
function optimize(){if(!state.sequence.length)throw Error('先添加动作，再自动优化');const seq=state.sequence.map(x=>({id:x.id,beats:Math.max(x.beats,byId.get(x.id).beats)}));for(let i=1;i<seq.length;i++){const a=byId.get(seq[i-1].id),b=byId.get(seq[i].id);if(edge(a,b)){const path=bridge(a,b);if(!path)throw Error('暂时无法自动优化，请调整动作序列');seq.splice(i,0,...path.map(d=>({id:d.id,beats:d.beats})));i+=path.length}}if(seq.length>200)throw Error('优化后超过 200 个动作');let duration=seq.reduce((s,x)=>s+x.beats*60/state.bpm,0);if(duration>120)throw Error('当前动作超过 120 秒，请减少动作或提高 BPM');let last=byId.get(seq.at(-1).id);
let endingAdded=false;
if(last.type!=='收尾'){
  const endings=DATA.filter(action=>action.ready && action.type==='收尾' && action.stable &&
    !edge(last,action) && duration+action.beats*60/state.bpm<=120);
  if(seq.length<200 && endings.length){
    last=endings[Math.floor(Math.random()*endings.length)];
    seq.push({id:last.id,beats:last.beats});
    duration+=last.beats*60/state.bpm;
    endingAdded=true;
  }
}
let target=Math.max(2,state.target,duration);if(!last.stable&&target>duration+.001){target=duration;if(target<2)throw Error('当前末姿无法补时，请添加稳定收尾动作')}state.sequence=seq;state.target=Number(target.toFixed(6));return {sequence:state.sequence,target:state.target,endingAdded,endingMissing:last.type!=='收尾'}}
function generate(){const p=plan();if(p.issues.length)throw Error('请先处理序列提示，或点击自动优化');if(state.music==='自定义'&&!state.customMusic.trim())throw Error('请输入自定义音乐风格');return {prompt:makePrompt(p),story:p.rows.map(r=>`${r.start.toFixed(2)}–${r.end.toFixed(2)} 秒 · ${r.name} · ${publicSummary(r)}。机位：${state.camera==='fixed'?'正面全身固定':'全身横向同步跟随'}。`).concat(p.hold?[`${p.time.toFixed(2)}–${state.target.toFixed(2)} 秒 · 稳定保持末姿，保留自然呼吸。`]:[])}}
function catalog(body){
  const {query='',style='全部舞种',type='全部类型'}=body;
  const index=body.index??state.sequence.length,replacing=body.replacing??null;
  if(typeof query!=='string'||query.length>120||!Number.isInteger(index)||index<0||index>state.sequence.length||(replacing!==null&&(replacing!==index||index>=state.sequence.length)))throw Error('动作查询参数无效');
  if(replacing===null&&index!==state.sequence.length)throw Error('只能在序列末尾添加动作');
  const q=query.trim().toLowerCase();
  const items=DATA.filter(d=>(style==='全部舞种'||d.style===style)&&(type==='全部类型'||d.type===type)&&[d.id,d.name,moveDisplayName(d,body.locale)].join(' ').toLowerCase().includes(q));
  return {items:items.map(d=>({id:d.id,name:moveDisplayName(d,body.locale),beats:d.beats,compatible:Boolean(d.ready&&!insertionReason(d,index,replacing))}))};
}
return {analyze,optimize,generate,catalog};}
const windows=new Map(),operationWindows=new Map();
function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}})}
export default {async fetch(request,env={}){const url=new URL(request.url);const denial=await guardRequest(request,url,env);if(denial)return denial;if(url.pathname==='/entry-check')return entryCheck(request,env,url);if(['GET','HEAD'].includes(request.method)&&url.pathname==='/'&&!url.searchParams.has('lang')){
const language=(request.headers.get('Accept-Language')||'').split(',')[0].split(';')[0].trim();
if(language&&!/^zh(?:-|$)/i.test(language)){url.pathname='/en';return new Response(null,{status:302,headers:{Location:url.href,Vary:'Accept-Language','Cache-Control':'no-store'}});}
}
if(['GET','HEAD'].includes(request.method)&&url.pathname==='/en/'){url.pathname='/en';return Response.redirect(url,308);}
if(['GET','HEAD'].includes(request.method)&&['/','/index.html','/en'].includes(url.pathname))return new Response(request.method==='HEAD'?null:url.pathname==='/en'?HTML_EN:HTML,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin',...(url.protocol==='https:'&&{'strict-transport-security':'max-age=31536000'})}});if(!['/api/analyze','/api/optimize','/api/generate','/api/catalog','/api/template'].includes(url.pathname))return url.pathname.startsWith('/api/') ? response({error:'Not found'},404) : new Response(request.method==='HEAD'?null:HTML_404,{status:404,headers:{'Content-Type':'text/html; charset=utf-8'}});if(request.method!=='POST')return response({error:'Method not allowed'},405);if(request.headers.get('origin')!==url.origin||request.headers.get('x-dance-request')!=='1'||!request.headers.get('content-type')?.startsWith('application/json')||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site')))return response({error:'请求来源无效，请从网站页面操作'},403);if(!await entryAllowed(request,env,url))return response({error:'请先完成网站人机验证'},403);const now=Date.now(),ip=request.headers.get('cf-connecting-ip')||'unknown';if(windows.size>5000)for(const [k,v]of windows)if(now-v.start>60000)windows.delete(k);let w=windows.get(ip);if(!w||now-w.start>60000){w={start:now,count:0};windows.set(ip,w)}if(++w.count>120)return response({error:'操作过于频繁，请稍后再试'},429);const bucket=ip+':'+url.pathname;let ow=operationWindows.get(bucket);if(!ow||now-ow.start>60000){ow={start:now,count:0};operationWindows.set(bucket,ow)}if(operationWindows.size>10000)for(const [k,v]of operationWindows)if(now-v.start>60000)operationWindows.delete(k);const limit=url.pathname==='/api/generate'?60:url.pathname==='/api/optimize'?20:80;if(++ow.count>limit)return response({error:'此操作过于频繁，请一分钟后再试'},429);if(Number(request.headers.get('content-length')||0)>65536)return response({error:'项目文件过大'},413);try{const reader=request.body?.getReader();if(!reader)throw Error('请求为空');let chunks=[],size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return response({error:'项目文件过大'},413)}chunks.push(value)}const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength}const body=JSON.parse(new TextDecoder().decode(bytes));if(url.pathname!=='/api/template')validate(body.state);const usageDenial=await guardApiUsage(request,env,url.pathname,body);if(usageDenial)return usageDenial;if(url.pathname==='/api/template'){const template=getTemplate(new Map([['宅舞',0],['K-pop',33],['古风',65]]).get(body.choice)??body.choice);return template?response(template):response({error:'请选择有效模板'},400);}const e=engine(body.state);if(url.pathname==='/api/catalog')return response(e.catalog(body));if(url.pathname==='/api/analyze'){const n=body.state.sequence.length,index=body.index??n,replacing=body.replacing??null;if(!Number.isInteger(index)||index<0||index>n||(replacing!==null&&(replacing!==index||index>=n)))throw Error('插入位置无效');return response(e.analyze(body.autoTarget===true,body.locale))}return url.pathname==='/api/optimize'?response(e.optimize()):await generateCached(body.state,e)}catch(e){return response({error:e instanceof SyntaxError?'项目格式不正确':e.message||'无法处理请求'},400)}}};

const productionHost = 'dance.zwh233.top';
const blockMilliseconds = 60000;
const templateBlockMilliseconds = 600000;
const hourlyLimits = new Map([['/api/catalog',240],['/api/analyze',240],['/api/optimize',60],['/api/generate',30]]);

export class IpThrottle {
  constructor(ctx) {
    this.storage = ctx.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const input = request.method === 'POST' ? await request.json() : null;
    if (input) return this.guardUsage(url.pathname, input);
    const now = Date.now();
    const status = this.storage.transactionSync(() => {
      const sql = this.storage.sql;
      sql.exec('CREATE TABLE IF NOT EXISTS rate (id INTEGER PRIMARY KEY, hits TEXT, blocked_until INTEGER)');
      const state = sql.exec('SELECT hits, blocked_until FROM rate WHERE id=1').toArray()[0];
      if (state?.blocked_until > now) return 429;
      const hits = JSON.parse(state?.hits ?? '[]').filter(time => time > now - 1000);
      hits.push(now);
      const route = new URL(request.url).pathname;
      let templateBurst = false;
      if (route === '/api/template') {
        const templateState = sql.exec('SELECT hits FROM rate WHERE id=2').toArray()[0];
        const templateHits = JSON.parse(templateState?.hits ?? '[]').filter(time => time > now - 1000);
        templateHits.push(now);
        templateBurst = templateHits.length > 10;
        sql.exec('INSERT OR REPLACE INTO rate VALUES (2, ?, 0)', JSON.stringify(templateBurst ? [] : templateHits));
      }
      const exceeded = hits.length > 100 || templateBurst;
      sql.exec('INSERT OR REPLACE INTO rate VALUES (1, ?, ?)', JSON.stringify(exceeded ? [] : hits), exceeded ? now + (templateBurst ? templateBlockMilliseconds : blockMilliseconds) : 0);
      if (exceeded) return 429;
      const quota = hourlyLimits.get(route);
      if (!quota) return 204;
      sql.exec('CREATE TABLE IF NOT EXISTS quotas (route TEXT PRIMARY KEY, expires INTEGER, count INTEGER)');
      const row = sql.exec('SELECT expires, count FROM quotas WHERE route=?',route).toArray()[0];
      const active = row?.expires > now;
      const count = active ? row.count : 0;
      if (count >= quota) return 429;
      sql.exec('INSERT OR REPLACE INTO quotas VALUES (?, ?, ?)',route,active ? row.expires : now+3600000,count+1);
      return 204;
    });
    return new Response(null, {status});
  }
  guardUsage(route, {predecessor, verified, rateLimit, coverageLimit}) {
    const now = Date.now();
    const status = this.storage.transactionSync(() => {
      const sql = this.storage.sql;
      sql.exec('CREATE TABLE IF NOT EXISTS usage (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
      const usage = JSON.parse(sql.exec('SELECT data FROM usage WHERE id=1').toArray()[0]?.data ?? '{}');
      if (usage.minute !== Math.floor(now / 60000)) {
        usage.minute = Math.floor(now / 60000);
        usage.total = usage.costly = usage.generate = 0;
      }
      if (usage.hour !== Math.floor(now / 3600000)) {
        usage.hour = Math.floor(now / 3600000);
        usage.predecessors = [];
      }
      if (!verified) {
        usage.total++;
        if (hourlyLimits.has(route)) usage.costly++;
        if (route === '/api/generate') usage.generate++;
      }
      if (predecessor && !usage.predecessors.includes(predecessor) && usage.predecessors.length < 81) {
        usage.predecessors.push(predecessor);
      }
      sql.exec('INSERT OR REPLACE INTO usage VALUES (1, ?)', JSON.stringify(usage));
      if (rateLimit && (usage.total > 60 || usage.generate > 5)) return 429;
      if (coverageLimit && predecessor && usage.predecessors.length > 80) return 430;

      return 204;
    });
    return new Response(null, {status});
  }

}

async function guardRequest(request, url, env) {
  if (env.LOCAL_PREVIEW === '1' && url.hostname === '127.0.0.1' && !request.cf) return null;
  if (url.hostname !== productionHost) return response({error:'Not found'},404);
  if (url.protocol === 'http:') {
    url.protocol = 'https:';
    return Response.redirect(url,308);
  }

  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || !env.IP_THROTTLE) {
    return response({error:'服务暂不可用'},503);
  }
  const limit = await env.IP_THROTTLE.getByName(ip).fetch('https://rate.internal'+url.pathname);
  if (limit.status === 429) {
    const reply=response({error:'请求过于频繁，请稍后重试'},429);
    reply.headers.set('Retry-After',url.pathname==='/api/template'?'600':'60');
    return reply;
  }
  if (limit.status !== 204) return response({error:'服务暂不可用'},503);

  return null;
}

async function guardApiUsage(request, env, route, body) {
  if (env.LOCAL_PREVIEW === '1' && new URL(request.url).hostname === '127.0.0.1') return null;
  const ip = request.headers.get('CF-Connecting-IP');
  const predecessor = route === '/api/catalog' ? body.state.sequence[(body.index ?? body.state.sequence.length)-1]?.id : null;
  const throttle = env.IP_THROTTLE.getByName(ip);
  const check = verified => throttle.fetch('https://rate.internal'+route, {
    method:'POST',
    body:JSON.stringify({predecessor,verified,rateLimit:env.FEATURE_RATE_LIMIT!=='0',coverageLimit:env.FEATURE_PREDECESSOR_GUARD!=='0'}),
  });
  const result = await check(false);
  if (result.status===204) return null;
  if (result.status===401 && env.TURNSTILE_SITE_KEY) return response({error:'请完成人机验证',siteKey:env.TURNSTILE_SITE_KEY},401);
  if (result.status===429 || result.status===430) {
    const reply=response({error:'请求过于频繁，请稍后重试'},429);
    const windowSeconds=result.status===430?3600:60;
    reply.headers.set('Retry-After',String(windowSeconds-Math.floor(Date.now()/1000)%windowSeconds));
    return reply;
  }
  return response({error:'服务暂不可用'},503);
}

async function generateCached(state, engine) {
  const cache = globalThis.caches?.default;
  if (!cache) return response(engine.generate());
  const {customMusic,...settings}=validate(state);
  if (customMusic.length>120) throw Error('自定义音乐最多 120 字符');
  if (settings.music==='自定义' && !customMusic.trim()) throw Error('请输入自定义音乐风格');
  const key = JSON.stringify({...settings,customMusic:settings.music==='自定义'?customMusic:null});
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const hash = Array.from(new Uint8Array(digest), byte=>byte.toString(16).padStart(2,'0')).join('');
  const cacheKey = 'https://'+productionHost+'/internal-prompt-cache/v2/'+hash;
  const hit = await cache.match(cacheKey);
  if (hit) return response(await hit.json());
  const output = engine.generate();
  const entry = new Response(JSON.stringify(output), {headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}});
  await cache.put(cacheKey, entry).catch(()=>{});
  return response(output);
}


async function entryKey(env) {
  return crypto.subtle.importKey('raw',new TextEncoder().encode(env.TURNSTILE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}

async function entryAllowed(request,env,url) {
  if(env.LOCAL_PREVIEW==='1'&&url.hostname==='127.0.0.1'&&!request.cf)return true;
  if(!env.TURNSTILE_SECRET)return false;
  const match=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-dance-entry=(\d{13})\.([a-f0-9]{64})(?:;|$)/);
  if(!match||Number(match[1])<=Date.now())return false;
  return crypto.subtle.verify('HMAC',await entryKey(env),Uint8Array.from(match[2].match(/../g),x=>parseInt(x,16)),new TextEncoder().encode(match[1]));
}

async function entryCheck(request,env,url) {
  if(await entryAllowed(request,env,url))return response({verified:true});
  if(!env.TURNSTILE_SITE_KEY||!env.TURNSTILE_SECRET)return response({error:'人机验证暂不可用'},503);
  if(request.method==='GET')return response({siteKey:env.TURNSTILE_SITE_KEY});
  if(request.method!=='POST'||request.headers.get('Origin')!==url.origin)return response({error:'请求无效'},403);
  try {
    const {token}=await request.json();
    if(typeof token!=='string'||!token||token.length>2048)return response({error:'验证无效，请重试'},400);
    const result=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token}),signal:AbortSignal.timeout(8000)
    }).then(r=>r.json());
    if(!result.success||result.hostname!==productionHost||result.action!=='site_entry')return response({error:'验证失败，请重试'},403);
    const expires=String(Date.now()+86400000);
    const signature=await crypto.subtle.sign('HMAC',await entryKey(env),new TextEncoder().encode(expires));
    const hex=Array.from(new Uint8Array(signature),x=>x.toString(16).padStart(2,'0')).join('');
    const reply=response({verified:true});
    reply.headers.set('Set-Cookie','__Host-dance-entry='+expires+'.'+hex+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400');
    return reply;
  } catch {
    return response({error:'验证暂不可用，请重试'},503);
  }
}