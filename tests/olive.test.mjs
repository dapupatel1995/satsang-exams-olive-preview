import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {exams,findExam,findBook} from '../miniapp/books/catalog.mjs';
const source=file=>readFileSync(new URL('../miniapp/books/'+file,import.meta.url),'utf8').replace(/^import .*$/gm,'');
function mock(search){
  const nodes={};
  const node=()=>({style:{},clientWidth:375,children:[],addEventListener(){},add(){},setAttribute(){},
    replaceChildren(){this.children=[]},append(...kids){this.children.push(...kids)},getContext(){return {}}});
  return {nodes,exams,findBook,findExam,location:{search},URL,URLSearchParams,
    document:{createElement:node,getElementById:id=>nodes[id]??=node()},
    Option:class {},window:{addEventListener(){}},App:{back(){}},Tabs:{mount(){}},
    lastKey:()=> 'last',marksKey:()=> 'marks',marks:()=>[5],
    state:{ready:Promise.resolve(),get:()=>15,onChange(){}},
    AbortController,clearTimeout,setTimeout:(fn,n)=>setTimeout(fn,n).unref()};
}
test('each exam links to its own books',()=>{
  for(const exam of exams){
    const ctx=mock('?x='+exam.id);
    vm.runInNewContext(source('library.mjs'),ctx);
    assert.deepEqual(ctx.nodes.list.children.map(a=>a.href),exam.books.map(b=>'reader.html?v=3&x='+exam.id+'&b='+b.id));
  }
});
test('a notebook jump previews a valid page without overwriting progress',async()=>{
  for(const [page,expected] of [[5,5],[0,15],[99,15],['bad',15]]){
    const ctx=mock('?x=prarambha&b=ksp&from=notebook&page='+page),writes=[];
    ctx.state.set=(k,v)=>writes.push(v);
    ctx.fetch=async()=>({ok:true,headers:{get:()=> 'application/pdf'}});
    const pdf={numPages:82,getPage:async()=>({getViewport:()=>({width:350,height:500}),render:()=>({promise:Promise.resolve(),cancel(){}})})};
    ctx.libMock={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve(pdf)})};
    await vm.runInNewContext(source('reader.mjs').replace("await import('../vendor/pdfjs/pdf.mjs')","libMock").replace('import.meta.url',JSON.stringify(import.meta.url)),ctx);
    assert.equal(ctx.nodes.page.value,expected);
    assert.equal(ctx.nodes.back.href,'../notebook/?x=prarambha');
    assert.deepEqual(writes,[]);
    await ctx.nodes.next.onclick();
    assert.deepEqual(writes,[expected+1]);
  }
});
