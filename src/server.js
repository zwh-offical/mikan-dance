const DEMOS={"宅舞": ["S001", "S002", "S003", "S004", "S005", "S006"], "K-pop": ["S007", "S008", "S009", "S010", "S011", "S012"], "古风": ["S013", "S014", "S015", "S016", "S017", "S018"]};
const extraDemos=Array.from({length:97},(_,index)=>{
  const group=index<33?0:index<65?1:2;
  const variant=index-[0,33,65][group];
  const style=['宅舞','K-pop','古风'][group];
  const start=[0,6,11][group], width=[6,5,5][group];
  const sequence=Array.from({length:4},(_,step)=>{
    const foot=(variant+step*[1,3,5][group])%22;
    const gesture=start+(Math.floor(variant/22)+step)%width;
    return {id:'S'+String(19+foot*16+gesture).padStart(3,'0'),beats:4};
  });
  return {name:style+' · '+String(variant+1).padStart(2,'0'),sequence};
});

function getTemplate(choice){
  if(Number.isInteger(choice)&&choice>=0&&choice<extraDemos.length)return extraDemos[choice];
  if(typeof choice==='string'&&Object.hasOwn(DEMOS,choice)){
    return {name:choice,sequence:DEMOS[choice].map(id=>({id,beats:2}))};
  }
  throw Error('请选择有效模板');
}
const byId=new Map(DATA.map(d=>[d.id,d]));
const MUSIC_PRESETS={'明亮流行':'Bright pop music with a clear rhythmic pulse.','K-pop 舞曲':'K-pop dance production with punchy drums and crisp electronic accents.','日系电子流行':'Japanese electronic pop with playful synth melodies.','古风国乐':'Chinese-inspired instrumental music with plucked strings and flowing melodic phrases.','嘻哈律动':'Hip-hop instrumental with a grounded groove and clear kick and snare.','轻柔氛围':'Soft atmospheric instrumental with a gentle, steady pulse.'};
function engine(input){let state=input;
function validate(s){if(!s||!Array.isArray(s.sequence)||s.sequence.length>200||!Number.isFinite(s.bpm)||s.bpm<40||s.bpm>220||!Number.isFinite(s.target)||s.target<2||s.target>120)throw Error('项目参数不合法');for(const x of s.sequence)if(!byId.get(x.id)?.ready||!Number.isFinite(x.beats)||x.beats<.5||x.beats>64||x.beats*2%1)throw Error('包含未知动作或不合法拍数');const music=['明亮流行','K-pop 舞曲','日系电子流行','古风国乐','嘻哈律动','轻柔氛围','自定义'].includes(s.music)?s.music:'明亮流行';return {version:2,sequence:s.sequence.map(x=>({id:x.id,beats:x.beats})),bpm:s.bpm,target:s.target,camera:s.camera==='follow'?'follow':'fixed',music,customMusic:typeof s.customMusic==='string'?s.customMusic:''}}
function norm(s){return s.replace(/[\s、，,。；;:：()（）\-]/g,'').replace(/双手垂于体侧/g,'双手体侧').replace(/双臂自然下垂/g,'双手体侧')}
function resolveEntry(d){const m=d.entry.match(/^([A-Z]\d+)\s*出态$/);return m&&byId.has(m[1])?byId.get(m[1]).exit:d.entry}
function edge(a,b){if(!a||!b)return '';if(a.id===b.id)return '相邻动作重复';const out=a.exit,entry=resolveEntry(b);if(!out||!entry)return '起止姿态信息不足';if(norm(out)===norm(entry))return '';const standing=!/跪|坐|卧|趴|撑地|躺|地面|空中/.test(out);if(standing&&/^(任意|任一)(站姿|手位)?$/.test(entry.trim())&&b.type!=='地面')return '';return '前一动作末姿与下一动作入态不匹配'}
function sequenceConflicts(seq){const problems=[];for(let i=1;i<seq.length;i++){const reason=edge(byId.get(seq[i-1].id),byId.get(seq[i].id));if(reason)problems.push({i,reason})}return problems}
function insertionReason(d,index=state.sequence.length,replacing=null){if(!d.ready)return d.reason;if(state.sequence.length>=200&&replacing===null)return '动作数量已达上限';const prev=byId.get(state.sequence[index-1]?.id),next=byId.get(state.sequence[index+(replacing===null?0:1)]?.id);const first=edge(prev,d);if(first)return '与前一动作冲突：'+first;const second=edge(d,next);return second?'与后一动作冲突：'+second:''}
function plan(){let time=0,rows=[],issues=[];state.sequence.forEach(x=>{const d=byId.get(x.id),start=time;time+=x.beats*60/state.bpm;rows.push({...d,start,end:time,beats:x.beats});if(x.beats<d.beats)issues.push(d.id+' 拍数少于建议 '+d.beats+' 拍')});sequenceConflicts(state.sequence).forEach(c=>issues.push('第 '+c.i+' → '+(c.i+1)+' 个动作：'+c.reason));if(!rows.length)issues.push('请先添加动作');if(time>state.target+.001)issues.push('动作超出目标 '+(time-state.target).toFixed(2)+' 秒');const remain=state.target-time,hold=remain>.001&&rows.length&&rows.at(-1).stable;if(remain>.001&&rows.length&&!hold)issues.push('末姿不适合定格补时，可点击自动优化');return{rows,time,hold,remain,issues}}
function bridge(a,b){const pool=DATA.filter(d=>d.ready&&d.id!==a.id&&d.id!==b.id);for(const d of pool)if(!edge(a,d)&&!edge(d,b))return[d];for(const d of pool.filter(d=>!edge(a,d)))for(const e of pool)if(!edge(d,e)&&!edge(e,b))return[d,e];return null}
function makePrompt(p){const music=state.music==='自定义'?state.customMusic:MUSIC_PRESETS[state.music];return `One adult solo dancer, consistent identity and outfit, neutral studio background. Full body including hands and feet stays visible. One continuous take, no cuts, no extra people. Tempo ${state.bpm} BPM; duration ${state.target} seconds. Beat grid is a choreography plan, not audio-verified.\nCAMERA: Real camera at chest height, 5 metres in front, level lens facing the dancer. ${state.camera==='fixed'?'Locked-off camera throughout.':'Camera tracks laterally with the dancer at constant distance; movement starts with the dancer and slows with recovery; no zoom.'}\n\n`+p.rows.map(r=>`${r.start.toFixed(3)}–${r.end.toFixed(3)}s (${r.beats} beats): Perform the selected ${r.style} movement “${r.name}” over this interval and finish with a controlled recovery. Camera maintains full-body framing during the same time interval.`).join('\n')+(p.hold?`\n${p.time.toFixed(3)}–${state.target.toFixed(3)}s: Keep the final balanced pose with natural breathing; no additional gesture. Camera holds the same framing.`:'')+'\n\nNatural weight transfer, believable inertia, continuous motion and clean recovery. No teleportation, wardrobe changes, body morphing, duplicated limbs or abrupt framing changes.\n\nMUSIC STYLE:\n'+music}
state=validate(state);if(state.customMusic.length>8000)throw Error('自定义音乐最多 8000 字符');
function publicSummary(action){return [action.style,action.type].filter(Boolean).join(' · ')}
function analyze(){const p=plan();return {plan:{time:p.time,remain:p.remain,hold:p.hold,issues:p.issues.slice(0,1).map(issue=>issue.includes(' → ')?'请调整动作衔接':issue),rows:p.rows.map(r=>({id:r.id,name:r.name,summary:publicSummary(r),beats:r.beats,minBeats:byId.get(r.id).beats,start:r.start,end:r.end}))},firstConflict:sequenceConflicts(state.sequence)[0]?.i??null}}
function optimize(){if(!state.sequence.length)throw Error('先添加动作，再自动优化');let seq=state.sequence.map(x=>({id:x.id,beats:Math.max(x.beats,byId.get(x.id).beats)})),inserted=0;for(let i=1;i<seq.length;i++){const a=byId.get(seq[i-1].id),b=byId.get(seq[i].id);if(edge(a,b)){const path=bridge(a,b);if(!path)throw Error('暂时无法自动优化，请调整动作序列');seq.splice(i,0,...path.map(d=>({id:d.id,beats:d.beats})));inserted+=path.length;i+=path.length}}if(seq.length>200)throw Error('优化后超过 200 个动作');const duration=seq.reduce((s,x)=>s+x.beats*60/state.bpm,0);if(duration>120)throw Error('当前动作超过 120 秒，请减少动作或提高 BPM');const last=byId.get(seq.at(-1).id);let target=Math.max(2,state.target,duration);if(!last.stable&&target>duration+.001){target=duration;if(target<2)throw Error('当前末姿无法补时，请添加稳定收尾动作')}state.sequence=seq;state.target=Number(target.toFixed(6));return {sequence:state.sequence,target:state.target,message:'已完成自动优化'}}
function generate(){const p=plan();if(p.issues.length)throw Error('请先处理序列提示，或点击自动优化');if(state.music==='自定义'&&!state.customMusic.trim())throw Error('请输入自定义音乐风格');return {prompt:makePrompt(p),story:p.rows.map(r=>`${r.start.toFixed(2)}–${r.end.toFixed(2)} 秒 · ${r.name} · ${publicSummary(r)}。机位：${state.camera==='fixed'?'正面全身固定':'全身横向同步跟随'}。`).concat(p.hold?[`${p.time.toFixed(2)}–${state.target.toFixed(2)} 秒 · 稳定保持末姿，保留自然呼吸。`]:[])}}
function catalog(body){const {query='',style='全部舞种',type='全部类型',page=0}=body,index=body.index??state.sequence.length,replacing=body.replacing??null;if(typeof query!=='string'||query.length>120||!Number.isInteger(page)||page<0||page>100||!Number.isInteger(index)||index<0||index>state.sequence.length||(replacing!==null&&(replacing!==index||index>=state.sequence.length)))throw Error('动作查询参数无效');if(replacing===null&&index!==state.sequence.length)throw Error('只能在序列末尾添加动作');const q=query.toLowerCase();const items=DATA.filter(d=>d.ready&&(style==='全部舞种'||d.style===style)&&(type==='全部类型'||d.type===type)&&[d.id,d.name,d.style,d.type].join(' ').toLowerCase().includes(q)).filter(d=>!insertionReason(d,index,replacing));return {items:items.slice(page*24,(page+1)*24).map(({id,name,beats})=>({id,name,beats})),page,hasMore:(page+1)*24<items.length}}
return {analyze,optimize,generate,catalog};}
const windows=new Map(),operationWindows=new Map();
function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}})}
export default {async fetch(request,env={}){const url=new URL(request.url);const denial=await guardRequest(request,url,env);if(denial)return denial;if(request.method==='GET'&&url.pathname==='/verify-template-email')return verifyTemplateEmail(request,env);if(request.method==='GET'&&(url.pathname==='/'||url.pathname==='/index.html'))return new Response(HTML,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin',...(url.protocol==='https:'&&{'strict-transport-security':'max-age=31536000'})}});if(!['/api/analyze','/api/optimize','/api/generate','/api/catalog','/api/template'].includes(url.pathname))return response({error:'Not found'},404);if(request.method!=='POST')return response({error:'Method not allowed'},405);if(request.headers.get('origin')!==url.origin||request.headers.get('x-dance-request')!=='1'||!request.headers.get('content-type')?.startsWith('application/json')||['cross-site','same-site'].includes(request.headers.get('sec-fetch-site')))return response({error:'请求来源无效，请从网站页面操作'},403);const now=Date.now(),ip=request.headers.get('cf-connecting-ip')||'unknown';if(windows.size>5000)for(const [k,v]of windows)if(now-v.start>60000)windows.delete(k);let w=windows.get(ip);if(!w||now-w.start>60000){w={start:now,count:0};windows.set(ip,w)}if(++w.count>120)return response({error:'操作过于频繁，请稍后再试'},429);const bucket=ip+':'+url.pathname;let ow=operationWindows.get(bucket);if(!ow||now-ow.start>60000){ow={start:now,count:0};operationWindows.set(bucket,ow)}if(operationWindows.size>10000)for(const [k,v]of operationWindows)if(now-v.start>60000)operationWindows.delete(k);const limit=url.pathname==='/api/generate'?20:url.pathname==='/api/optimize'?20:80;if(++ow.count>limit)return response({error:'此操作过于频繁，请一分钟后再试'},429);if(Number(request.headers.get('content-length')||0)>65536)return response({error:'项目文件过大'},413);try{const reader=request.body?.getReader();if(!reader)throw Error('请求为空');let chunks=[],size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();return response({error:'项目文件过大'},413)}chunks.push(value)}const bytes=new Uint8Array(size);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.byteLength}const body=JSON.parse(new TextDecoder().decode(bytes));if(url.pathname==='/api/template')return loadTemplate(request,env,body);const e=engine(body.state);if(url.pathname==='/api/catalog')return response(e.catalog(body));if(url.pathname==='/api/analyze'){const n=body.state.sequence.length,index=body.index??n,replacing=body.replacing??null;if(!Number.isInteger(index)||index<0||index>n||(replacing!==null&&(replacing!==index||index>=n)))throw Error('插入位置无效');return response(e.analyze(index,replacing))}return response(url.pathname==='/api/optimize'?e.optimize():e.generate())}catch(e){return response({error:e instanceof SyntaxError?'项目格式不正确':e.message||'无法处理请求'},400)}}};

const productionHost = 'dance.zwh233.top';
const blockMilliseconds = 60000;
const templateBlockMilliseconds = 600000;
const hourlyLimits = new Map([['/api/catalog',240],['/api/analyze',240],['/api/optimize',60],['/api/generate',20]]);

export class IpThrottle {
  constructor(ctx) {
    this.storage = ctx.storage;
  }

  async fetch(request) {
    if (request.method === 'POST') return this.templateSession(request);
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
  async templateSession(request) {
    const {verified,choice,emailVerified}=await request.json();
    const now=Date.now();
    const status=this.storage.transactionSync(()=>{
      const sql=this.storage.sql;
      sql.exec('CREATE TABLE IF NOT EXISTS template_session (id INTEGER PRIMARY KEY, expires INTEGER, choices TEXT)');
      let state=sql.exec('SELECT expires, choices FROM template_session WHERE id=1').toArray()[0];
      if(!state && verified)state={expires:now+1800000,choices:'[]'};
      if(!state || state.expires<=now)return 401;
      const choices=JSON.parse(state.choices);
      if(emailVerified){
        if(!choices.includes('email-verified'))choices.push('email-verified');
      }else if(!choices.includes(choice)){
        if(choices.length>=10&&!choices.includes('email-verified'))return 428;
        choices.push(choice);
      }
      sql.exec('INSERT OR REPLACE INTO template_session VALUES (1, ?, ?)',state.expires,JSON.stringify(choices));
      return 204;
    });
    return new Response(null,{status});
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
    return response({error:'请求过于频繁，请稍后重试'},429);
  }
  if (limit.status !== 204) return response({error:'服务暂不可用'},503);

  return null;
}

async function loadTemplate(request,env,body){
  const template=getTemplate(body.choice);
  if(env.LOCAL_PREVIEW==='1' && new URL(request.url).hostname==='127.0.0.1')return response(template);
  if(!env.TURNSTILE_SITE_KEY||!env.TURNSTILE_SECRET)return response({error:'模板验证暂不可用'},503);
  const challenge=()=>response({error:'请完成安全验证',siteKey:env.TURNSTILE_SITE_KEY},401);
  const token=body.turnstileToken;
  let session=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-dance-template=([a-f0-9]{64})(?:;|$)/)?.[1];
  let verified=false;
  if(typeof token==='string'&&token.length>0&&token.length<=2048){
    const result=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token}),signal:AbortSignal.timeout(8000)
    }).then(r=>r.json());
    if(!result.success||result.hostname!==productionHost||result.action!=='load_template')return challenge();
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    session=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    verified=true;
  }
  if(!session)return challenge();
  const result=await env.IP_THROTTLE.getByName('template:'+session).fetch('https://rate.internal/template',{
    method:'POST',body:JSON.stringify({verified,choice:body.choice})
  });
  if(result.status===401)return challenge();
  if(result.status!==204&&result.status!==428)return response({error:'模板验证暂不可用'},503);
  const reply=result.status===428?response({error:'继续加载模板前请验证邮箱',emailVerification:true},428):response(template);
  if(verified)reply.headers.set('Set-Cookie','__Host-dance-template='+session+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=1800');
  return reply;
}
async function verifyTemplateEmail(request,env){
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  const session=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-dance-template=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!token||!session||!env.ACCESS_AUD||!env.ACCESS_ISSUER)return new Response('邮箱验证暂不可用或模板会话已过期',{status:403});
  try{
    const parts=token.split('.');
    if(parts.length!==3)throw Error();
    const decode=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
    const parse=value=>JSON.parse(new TextDecoder().decode(decode(value)));
    const header=parse(parts[0]),claims=parse(parts[1]);
    if(header.alg!=='RS256'||claims.iss!==env.ACCESS_ISSUER||!Array.isArray(claims.aud)||!claims.aud.includes(env.ACCESS_AUD)||!Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000||typeof claims.email!=='string'||!claims.email.includes('@'))throw Error();
    const keys=await fetch(env.ACCESS_ISSUER+'/cdn-cgi/access/certs',{signal:AbortSignal.timeout(8000)}).then(r=>r.json());
    const jwk=keys.keys.find(key=>key.kid===header.kid);
    if(!jwk)throw Error();
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))throw Error();
    const result=await env.IP_THROTTLE.getByName('template:'+session).fetch('https://rate.internal/template',{
      method:'POST',body:JSON.stringify({emailVerified:true})
    });
    if(result.status!==204)throw Error();
    return new Response(null,{status:303,headers:{Location:'/#studio','Cache-Control':'no-store'}});
  }catch{
    return new Response('邮箱验证失败或模板会话已过期',{status:403,headers:{'Cache-Control':'no-store'}});
  }
}