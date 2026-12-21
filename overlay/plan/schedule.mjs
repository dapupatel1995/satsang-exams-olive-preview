// The 2027 PDF plans use viewer page numbers, including front matter.
export const starts=['2026-12-21','2027-01-04','2027-02-01'];
export const examDay='2027-03-07';
const pages={gc:108,ym:69,ksp:82,nc:128,sr:94,kv:108,sm:132,
  sc:188,r2:84,kp:128,pb:81,au:184,r3:92,pi:63,ks:132,gs:108};
const cards={prarambha:334,pravesh:1081,parichay:1399,pravin:1143};
export function today(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
// Round cumulative shares to nearest even on ties, as in the PDF generator.
function share(total,n,days){
  const x=total*n/days;
  return x%1===0.5?2*Math.round(x/2):Math.round(x);
}
export function schedule(exam,start){
  if(!starts.includes(start)||!exam)throw Error('Unknown plan');
  const {id,books}=exam;
  const total=books.reduce((sum,b)=>sum+pages[b.id],0);
  const length=(Date.parse(examDay)-Date.parse(start))/86400000+1;
  const days=(length/7-1)*5;
  const deck='../'+(id==='prarambha'?'flashcards':id)+'/';
  const review=[
    'Try 20 mixed questions without notes. Pick your two weakest topics.',
    'Write one short answer per book from memory. Check names and sequence in '+books.slice(0,2).map(b=>b.title).join(' and ')+'.',
    'Recite or explain a teaching, then write a full answer. Check '+books.slice(2).map(b=>b.title).join(', ')+'.',
    'Time a past paper or spend 30 minutes on 15 mixed questions and one written answer.',
    'Correct your rehearsal. Rewrite incomplete answers and retry the five hardest questions.',
    'Review bookmarks for 20 minutes. Check venue, time and supplies. Rest early.',
    'Exam day! Review familiar cues, arrive early and leave time to check your answers.'
  ];
  return Array.from({length},(_,i)=>{
    const date=new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10);
    const tasks=[];
    const add=(text,href)=>tasks.push({text,href,key:id+'_'+start+'_'+i+'_'+tasks.length});
    const week=Math.floor(i/7),weekday=i%7;
    if(i>=length-7)add(review[weekday]);
    else if(weekday===6)add('Catch up or rest. Retest weak topics if you scored below 8 out of 10.');
    else if(weekday===5){
      add('Write one answer from memory and correct it.');
      add('Retry 10 missed cards and take a 10-question quiz.',deck);
    }else{
      const n=week*5+weekday;
      let offset=0;
      for(const b of books){
        const first=Math.max(1,share(total,n,days)+1-offset);
        const last=Math.min(pages[b.id],share(total,n+1,days)-offset);
        if(first<=last){
          add(b.title+' · '+(first===last?'page '+first:'pages '+first+'–'+last),
            '../books/reader.html?x='+id+'&b='+b.id+'&page='+first+'&from=plan&day='+date);
          Object.assign(tasks.at(-1),{book:b.id,first,last});
        }
        offset+=pages[b.id];
      }
      const count=share(cards[id],n+1,days)-share(cards[id],n,days);
      add('Practise '+count+' new flashcards',deck);
      tasks.at(-1).count=count;
    }
    return {date,tasks,week:week+1};
  });
}
