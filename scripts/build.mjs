import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const english=read('src/english.html');
const dictionary=JSON.parse(english.match(/^const dictionary=(.*);$/m)[1]);
const pattern=new RegExp(Object.keys(dictionary).sort((a,b)=>b.length-a.length)
  .map(key=>key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
const translate=value=>value.replace(pattern,key=>dictionary[key]);
const page=read('src/page.html');
const alternatives='<link rel="alternate" hreflang="zh" href="https://dance.zwh233.top/"><link rel="alternate" hreflang="en" href="https://dance.zwh233.top/en">';
const localized=page.replace(/<(script|style|pre)\b[^>]*>[\s\S]*?<\/\1>|<option>([^<]*)<\/option>|<[^>]+>|[^<]+/gi,(part,protectedTag,option)=>{
  if(protectedTag)return part;
  if(option!==undefined)return '<option value="'+option.replaceAll('"','&quot;')+'">'+translate(option)+'</option>';
  if(part.startsWith('<'))return part.replace(/\b(title|placeholder|aria-label)="([^"]*)"/g,(_,attr,value)=>attr+'="'+translate(value)+'"');
  return translate(part);
}).replace(/<html lang="[^"]+"/,'<html lang="en"');
const render=(markup,path)=>markup.replace('</head>',alternatives+'<link rel="canonical" href="https://dance.zwh233.top'+path+'"></head>').replace('</body>',english+'</body>');
const data=JSON.parse(read('src/library.json'));
writeFileSync(new URL('worker.js',root),'const HTML='+JSON.stringify(render(page,'/'))+';\nconst HTML_EN='+JSON.stringify(render(localized,'/en'))+';\nconst HTML_404='+JSON.stringify(read('src/404.html'))+';\nconst DATA='+JSON.stringify(data)+';\n'+read('src/server.js'));
console.log('Built worker.js ('+data.length+' actions)');
