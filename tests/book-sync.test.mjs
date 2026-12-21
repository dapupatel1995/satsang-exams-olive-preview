import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {exams} from '../miniapp/books/catalog.mjs';
const src=(await readFile(new URL('../miniapp/books/state.mjs',import.meta.url),'utf8'))
  .replace(/^import .*$/m,'').replaceAll('export const','const')+'\nthis.state=state';
const last='prarambha:gc:last', mark='prarambha:gc:marks';
function client(remote,d={},drop=false){
  const disk=new Map([['tgstore:bookread_v1:42',JSON.stringify({d})]]);
  const label={after(){}}, button={};
  const cloud={
    getItems(keys,cb){cb(null,Object.fromEntries(keys.map(k=>[k,remote[k]||''])))},
    getItem(k,cb){cb(null,remote[k]||'')},
    setItem(k,v,cb){if(!drop)remote[k]=v;cb(null,true)}
  };
  const ctx={exams,window:{App:{inTg:true,user:{id:42}},Telegram:{WebApp:{isVersionAtLeast:()=>true,CloudStorage:cloud}},addEventListener(){}},
    localStorage:{getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)},
    document:{getElementById:id=>id==='storage'?label:null,createElement:()=>button,addEventListener(){}},
    setTimeout:(fn,n)=>setTimeout(fn,n).unref(),clearTimeout};
  vm.runInNewContext(src,ctx);
  return {state:ctx.state,label,button,recover(){drop=false}};
}
test('migrate legacy phone data despite newer automatic page one, then sync in reverse',async()=>{
 const remote={};
 const web=client(remote,{[last]:[200,1]});await web.state.ready;
 const phone=client(remote,{[last]:[100,12],[mark]:[90,[7]]});await phone.state.ready;phone.state.set(last,12);phone.state.set(mark,[7]);await phone.button.onclick();
 await web.button.onclick();
 assert.equal(web.state.get(last),12);
 assert.equal(web.state.get(mark)[0],7);
 web.state.set(mark,[]);web.state.set(last,17);
 await web.button.onclick();await phone.button.onclick();
 assert.equal(phone.state.get(last),17);assert.equal(phone.state.get(mark).length,0);
});
test('unconfirmed save is retried and verified',async()=>{
 const c=client({},{[last]:[100,12]},true);await c.state.ready;c.state.set(last,12);await c.button.onclick();
 assert.match(c.label.textContent,/unconfirmed/);
 c.recover();await c.button.onclick();assert.equal(c.label.textContent,'This device matches Telegram’s reply.');
});
test('cloud-only migration and untouched empty account',async()=>{
 const remote={};await client(remote).state.ready;assert.deepEqual(remote,{});
 remote.bookread_v1_m='{"n":32}';remote.bookread_v1_s21=JSON.stringify({[mark]:[10,[7]]});
 const c=client(remote);await c.state.ready;assert.equal(c.state.get(mark)[0],7);
});
test('opening and checking with stale page one never writes remote progress',async()=>{
 const r={books_v2_prarambha:JSON.stringify({[last]:[100000,12],[mark]:[90000,[7]]})};
 const before=JSON.stringify(r);
 const c=client(r,{[last]:[200,1]});await c.state.ready;await c.button.onclick();
 assert.equal(c.state.get(last),12);assert.equal(c.state.get(mark)[0],7);
 assert.equal(JSON.stringify(r),before);
});
