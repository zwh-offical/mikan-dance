import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const html=readFileSync(new URL('src/page.html',root),'utf8').replace('</body>',readFileSync(new URL('src/english.html',root),'utf8')+'</body>');
const data=JSON.parse(readFileSync(new URL('src/library.json',root),'utf8'));
const server=readFileSync(new URL('src/server.js',root),'utf8');
writeFileSync(new URL('worker.js',root),'const HTML='+JSON.stringify(html)+';\nconst DATA='+JSON.stringify(data)+';\n'+server);
console.log('Built worker.js ('+data.length+' actions)');
