import { findExam, findBook } from './catalog.mjs';
import { state, lastKey, marksKey, marks } from './state.mjs?v=3';
const $ = id=>document.getElementById(id);
const params=new URLSearchParams(location.search), exam=findExam(params.get('x'));
const book=exam&&findBook(exam.id,params.get('b'));
const fromNotes=book&&params.get('from')==='notebook';
const fromPlan=book&&params.get('from')==='plan';
const planDay=params.get('day')||'';
const requested=Number(params.get('page'));
if(fromNotes)$('back').textContent='‹ My Notebook';
if(fromPlan)$('back').textContent='‹ My Study Plan';
const back=fromPlan?'../plan/?x='+exam.id+(/^\d{4}-\d{2}-\d{2}$/.test(planDay)?'&day='+planDay:''):fromNotes?'../notebook/?x='+exam.id:exam?'./?v=3&x='+exam.id:'./';
$('back').href=back;App.back(back);
let pdf, page=1, wanted=1, zoom=1, task=null, generation=0, hasRendered=false, interacted=false, savePending=false;
const status=message=>{$('status').textContent=message};
const last=()=>lastKey(exam.id,book.id);
const marker=()=>marksKey(exam.id,book.id);
const clamp=n=>Math.min(pdf.numPages,Math.max(1,Math.trunc(Number(n)||1)));
function paintMarks(){
  const pages=marks(exam.id,book.id).filter(n=>n<=pdf.numPages);
  const saved=pages.includes(page);
  $('mark').textContent=saved?'Remove bookmark':'Bookmark';$('mark').setAttribute('aria-pressed',String(saved));
  $('marks').replaceChildren(new Option('Go to page…',''),...pages.map(n=>new Option('Page '+n,String(n))));
}
function paintControls(){
  $('page').value=page;$('page').max=pdf.numPages;$('total').textContent='/ '+pdf.numPages;
  $('prev').disabled=page<=1;$('next').disabled=page>=pdf.numPages;
  $('minus').disabled=zoom<=0.75;$('plus').disabled=zoom>=2;
  $('mark').disabled=!hasRendered;paintMarks();
}
async function render(n, save=true) {
  wanted=clamp(n);if(save){interacted=true;savePending=true}const id=++generation;
  if(task){const previous=task;previous.cancel();try{await previous.promise}catch(_){} }
  if(id!==generation)return;
  hasRendered=false; $('mark').disabled=true;status('Loading page '+wanted+'…');
  try {
    const target=wanted,p=await pdf.getPage(target);
    if(id!==generation)return;
    const base=p.getViewport({scale:1});
    const fit=Math.max(0.1,($('pageArea').clientWidth-18)/base.width);
    const viewport=p.getViewport({scale:Math.min(3,fit*zoom)});
    // Bound canvas memory on high-resolution phones; horizontal scroll at higher zoom.
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(8000000/(viewport.width*viewport.height)));
    const canvas=$('canvas');canvas.width=Math.max(1,Math.floor(viewport.width*ratio));canvas.height=Math.max(1,Math.floor(viewport.height*ratio));
    canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
    task=p.render({canvas,canvasContext:canvas.getContext('2d'),viewport,transform:[ratio,0,0,ratio,0,0]});
    await task.promise;
    if(id!==generation)return;
    page=target;hasRendered=true;paintControls();$('pageArea').scrollLeft=0;
    if(savePending){if(state.get(last())!==page)state.set(last(),page);savePending=false}
    status('Page '+page+' of '+pdf.numPages);
  } catch(e) {if(id===generation&&e.name!=='RenderingCancelledException')status('This page could not be displayed. Try another page or reopen the book.');}
}
async function start(){
  if(!book){status('Unknown textbook. Return to the library.');return}
  $('title').textContent=book.title;
  try {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    const response=await fetch(book.url,{method:'HEAD',cache:'no-store',signal:controller.signal})
      .finally(()=>clearTimeout(timer));
    if(response.status===404){status('This textbook has not been uploaded yet.');return}
    if(response.status===503){status('The textbook library is not available yet.');return}
    if(!response.ok||!response.headers.get('content-type')?.startsWith('application/pdf'))throw Error('file');
    let lib;
    try{lib=await import('../vendor/pdfjs/pdf.mjs')}catch(_){status('PDF reader assets are not installed. Please contact the app administrator.');return}
    const asset=path=>new URL('../vendor/pdfjs/'+path,import.meta.url).href;
    lib.GlobalWorkerOptions.workerSrc=asset('pdf.worker.mjs');
    const loading=lib.getDocument({
      url:book.url, cMapUrl:asset('cmaps/'), cMapPacked:true,
      standardFontDataUrl:asset('standard_fonts/'), wasmUrl:asset('wasm/'),
      isEvalSupported:false, enableXfa:false, disableStream:true, disableAutoFetch:true
    });
    let deadline;
    try {
      pdf=await Promise.race([loading.promise,new Promise((_,reject)=>{
        deadline=setTimeout(()=>reject(Error('PDF load timed out')),60000);
      })]);
    } catch(error) {
      loading.destroy().catch(()=>{});
      throw error;
    } finally { clearTimeout(deadline); }
    // Prefer cloud state, but never block the reader indefinitely on a failed SDK callback.
    const ready=await Promise.race([state.ready.then(()=>true),new Promise(r=>setTimeout(()=>r(false),2500))]);
    $('controls').hidden=false;$('pageArea').hidden=false;
    // Following a saved page is a preview until the user turns a page.
    const jump=(fromNotes||fromPlan)&&Number.isInteger(requested)&&requested>=1&&requested<=pdf.numPages;
    if(jump)interacted=true;
    await render(jump?requested:state.get(last())||1,false);
    state.onChange(()=>{
      if(!pdf)return;
      paintMarks();
      const saved=state.get(last());
      if(!interacted&&saved&&saved!==wanted)render(saved,false);
    });
    // If cloud startup exceeded the timeout, restore its page only if the reader
    // hasn't navigated or interacted with the book in the meantime.
    if(!ready)state.ready.then(()=>{if(!interacted&&state.get(last())!=null)render(state.get(last()),false)});
  } catch(_){status('Could not open this PDF. Check your connection and try again.');}
}
$('prev').onclick=()=>pdf&&render(wanted-1);
$('next').onclick=()=>pdf&&render(wanted+1);
$('page').onchange=()=>pdf&&render($('page').value);
$('minus').onclick=()=>{if(pdf){interacted=true;zoom=Math.max(.75,zoom-.25);render(wanted,false)}};
$('plus').onclick=()=>{if(pdf){interacted=true;zoom=Math.min(2,zoom+.25);render(wanted,false)}};
$('marks').onchange=()=>{if(pdf&&$('marks').value)render($('marks').value)};
$('mark').onclick=()=>{
  if(!hasRendered)return;interacted=true;
  const pages=marks(exam.id,book.id),saved=pages.includes(page);
  if(!saved&&pages.length>=50){status('Bookmark limit reached (50 per book). Remove one first.');return}
  state.set(marker(),saved?pages.filter(n=>n!==page):[...pages,page]);paintMarks();App.haptic('sel');
};
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(pdf)render(wanted,false)},200)});
start();
