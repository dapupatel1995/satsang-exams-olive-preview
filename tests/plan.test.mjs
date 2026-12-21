import test from 'node:test';
import assert from 'node:assert/strict';
import {exams} from '../miniapp/books/catalog.mjs';
import {schedule,starts,today} from '../miniapp/plan/schedule.mjs';
const keys=new Set();
for(const [i,e] of exams.entries())for(const [j,start] of starts.entries()){
  test(e.id+' '+start,()=>{
    const days=schedule(e,start),tasks=days.flatMap(d=>d.tasks);
    assert.equal(days.length,[77,63,35][j]);
    assert.equal(days[0].date,start);
    assert.equal(days.at(-1).date,'2027-03-07');
    assert.equal(days.at(-7).date,'2027-03-01');
    assert.equal(days.filter(d=>d.tasks.some(t=>t.book)).at(-1).date,'2027-02-26');
    assert.equal(tasks.reduce((a,t)=>a+(t.count||0),0),[334,1081,1399,1143][i]);
    let total=0;
    for(const b of e.books){
      let last=0;
      for(const t of tasks.filter(t=>t.book===b.id)){
        assert.equal(t.first,last+1);assert.ok(t.last>=t.first);last=t.last;
        assert.ok(t.href.includes('page='+t.first+'&from=plan'));
      }
      assert.ok(last>0);total+=last;
    }
    assert.equal(total,[259,462,481,579][i]);
    for(const t of tasks){assert.ok(!keys.has(t.key));keys.add(t.key)}
  });
}
test('local day and invalid plan',()=>{
  assert.equal(today(new Date(2026,11,21,23,59)),'2026-12-21');
  assert.throws(()=>schedule(exams[0],'2027-02-02'));
});

import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../miniapp/'+p,import.meta.url),'utf8');
test('planner checklist survives reopening, switching and undo',async()=>{
  const disk=new Map();
  async function visit(exam){
    const nodes={};
    function node(){return {options:[],children:[],replaceChildren(...items){this.options=items;this.children=items},append(...items){this.children.push(...items)},setAttribute(){}}}
    const ctx={document:{getElementById:k=>nodes[k]??=node(),createElement:node,addEventListener(){}},
      window:{addEventListener(){}},App:{back(){}},location:{search:'?x='+exam,hash:''},history:{replaceState(){}},
      localStorage:{getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)},URLSearchParams,
      Option:class{},starts,today,schedule,findExam:x=>exams.find(e=>e.id===x),setInterval(){},setTimeout(){}};
    vm.runInNewContext(read('shared/store.js'),ctx);ctx.Store=ctx.window.Store;
    vm.runInNewContext(read('plan/planner.mjs').replace(/^import .*$/gm,''),ctx);
    await new Promise(r=>setImmediate(r));
    const choose=i=>{nodes.start.value=starts[i];nodes.start.onchange()};
    const first=()=>{nodes.jump.value='0';nodes.jump.onchange();return nodes.tasks.children[0].children[0].children[0]};
    return {choose,first,nodes};
  }
  const a=await visit('prarambha');a.choose(0);
  const box=a.first();box.checked=true;box.onchange();
  a.choose(1);assert.equal(a.first().checked,false);
  a.choose(0);assert.equal(a.first().checked,true);
  const b=await visit('prarambha');assert.equal(b.nodes.start.value,starts[0]);
  const saved=b.first();assert.equal(saved.checked,true);saved.checked=false;saved.onchange();
  assert.equal((await visit('prarambha')).first().checked,false);
  assert.equal((await visit('pravin')).nodes.plan.hidden,true);
});
