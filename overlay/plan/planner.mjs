import {findExam} from '../books/catalog.mjs';
import {schedule,starts,today} from './schedule.mjs';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const exam=findExam(query.get('x'));
if(!exam)throw Error('Select an exam on Home');
App.back('../?tab=home');
$('exam').textContent=exam.name+' · Exam on March 7, 2027';
const user=App.inTg?(App.user?.id??crypto.randomUUID()):'guest';
const db=Store.open('study27',{localKey:'tgstore:study27:'+user});
const choice='start_'+exam.id;
const completed=t=>db.get(t.key)===1;
const format=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
let days=[],pos=0,version=0;
function current(){const now=today(),i=days.findIndex(d=>d.date>=now);return i<0?days.length-1:i}
function update(){
  const tasks=days.flatMap(d=>d.tasks);
  const done=tasks.filter(completed).length;
  $('summary').textContent=done+' / '+tasks.length+' tasks · '+Math.floor(100*done/tasks.length)+'%';
  $('bar').max=tasks.length;
  $('bar').value=done;
  const now=today();
  const overdue=days.filter(d=>d.date<now&&d.tasks.some(t=>!completed(t))).length;
  $('pace').textContent=now<days[0].date?'Starts '+format(days[0].date)+'. Preview your schedule below.':
    done===tasks.length?'All tasks complete!':overdue?overdue+' earlier day'+(overdue===1?'':'s')+' with unfinished work.':'All earlier days complete.';
  $('pending').disabled=done===tasks.length;
  days.forEach((d,i)=>{
    $('jump').options[i].textContent=(d.tasks.every(completed)?'✓ ':'')+format(d.date)+(d.date===now?' · Today':'');
  });
}
function display(i){
  pos=i;
  const day=days[i];
  $('jump').value=String(i);
  $('prev').disabled=i===0;
  $('next').disabled=i===days.length-1;
  $('today').disabled=today()<days[0].date||today()>days.at(-1).date;
  $('heading').textContent=(day.week===days.length/7?'Final week':'Week '+day.week)+' · '+format(day.date);
  $('tasks').replaceChildren();
  for(const task of day.tasks){
    const row=document.createElement('div'),label=document.createElement('label'),box=document.createElement('input');
    row.className='task';box.type='checkbox';box.checked=completed(task);
    box.onchange=()=>{db.set(task.key,box.checked?1:0);update();save()};
    label.append(box,task.text);row.append(label);
    if(task.href){
      const a=document.createElement('a');
      a.href=task.href;a.textContent=task.book?'Read':'Study';
      a.setAttribute('aria-label',a.textContent+' '+task.text);
      row.append(a);
    }
    $('tasks').append(row);
  }
  history.replaceState(null,'','?x='+exam.id+'&day='+day.date+location.hash);
  update();
}
function load(date){
  const start=db.get(choice);
  const valid=starts.includes(start);
  $('start').value=valid?start:'';
  $('plan').hidden=!valid;
  if(!valid)return;
  days=schedule(exam,start);
  $('jump').replaceChildren(...days.map((d,i)=>new Option(format(d.date),String(i))));
  const index=days.findIndex(d=>d.date===date);
  display(index<0?current():index);
}
async function save(){
  const id=++version;
  if(!db.cloud)return;
  $('status').textContent='Saving to Telegram…';
  const ok=await db.saveNow();
  if(id===version)$('status').textContent=ok?'Saved to Telegram.':'Telegram save unconfirmed. Keep this page open while it retries.';
}
$('start').onchange=()=>{
  if(!starts.includes($('start').value))return load(days[pos]?.date);
  db.set(choice,$('start').value);load();save();
};
$('prev').onclick=()=>display(pos-1);
$('next').onclick=()=>display(pos+1);
$('today').onclick=()=>display(current());
$('jump').onchange=()=>display(Number($('jump').value));
$('pending').onclick=()=>display(days.findIndex(d=>d.tasks.some(t=>!completed(t))));
let lastDate=today();
function rollover(){
  const now=today();
  if(now!==lastDate&&days.length)display(days[pos].date===lastDate?current():pos);
  lastDate=now;
}
setInterval(rollover,60000);
document.addEventListener('visibilitychange',rollover);
db.onChange(()=>load(days[pos]?.date||query.get('day')));
Promise.race([db.ready,new Promise(r=>setTimeout(r,3000))]).then(()=>{
  $('start').disabled=false;
  $('status').textContent=db.cloud?'Progress uses Telegram CloudStorage.':'Progress stays on this device.';
  load(new URLSearchParams(location.search).get('day'));
});
