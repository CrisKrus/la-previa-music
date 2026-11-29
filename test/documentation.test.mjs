import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const links=text=>[...text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)].map(match=>match[1]).filter(link=>!/^([a-z]+:|#)/i.test(link));
test('README y documentación tienen enlaces locales válidos',async()=>{
 const files=['README.md','AGENTS.md',...(await readdir(path.join(root,'docs'))).filter(name=>name.endsWith('.md')).map(name=>'docs/'+name)];
 for(const file of files)for(const link of links(await readFile(path.join(root,file),'utf8'))){const target=path.resolve(root,path.dirname(file),decodeURIComponent(link.split('#')[0]));await assert.doesNotReject(access(target),`${file}: enlace roto ${link}`);}
});
test('todas las guías son navegables desde el README y el índice de docs',async()=>{
 const pending=['README.md'],visited=new Set();
 while(pending.length){const file=pending.pop();if(visited.has(file))continue;visited.add(file);for(const link of links(await readFile(path.join(root,file),'utf8'))){const target=path.relative(root,path.resolve(root,path.dirname(file),decodeURIComponent(link.split('#')[0]))).replaceAll('\\','/');if(target.endsWith('.md'))pending.push(target);}}
 for(const name of await readdir(path.join(root,'docs')))if(name.endsWith('.md'))assert.ok(visited.has('docs/'+name),`Guía sin enlace: ${name}`);
});
