import {openDemoEventStore} from './indexeddb-event-store.mjs';

const $=id=>document.getElementById(id);
const fa=new Intl.NumberFormat('fa-IR');
const pct=new Intl.NumberFormat('fa-IR',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext',{timeZone:'Asia/Tehran',weekday:'long',day:'numeric',month:'long',year:'numeric'});
const timestamp=new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext',{timeZone:'Asia/Tehran',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const scope=Object.freeze({learnerId:'11111111-1111-4111-8111-111111111111',tenantId:'demo-finisher'});
const SOURCE='konkurplanner.learn';
const subjectName={biology:'زیست',chemistry:'شیمی',math:'ریاضی',physics:'فیزیک'};
const questions=[
  {text:'اگر دو نوبت ۲۵ دقیقه‌ای مطالعه کنی، مجموع چند دقیقه است؟',options:['۴۵','۵۰','۶۰'],answer:1},
  {text:'سه‌چهارمِ ۲۰ چند می‌شود؟',options:['۵','۱۰','۱۵'],answer:2},
  {text:'کدام گزینه یک بازهٔ زمانی کوتاه‌تر است؟',options:['۱۵ دقیقه','۳۰ دقیقه','۴۵ دقیقه'],answer:0},
  {text:'اگر از پنج کار، دو کار انجام شود، چند کار باقی می‌ماند؟',options:['۲','۳','۴'],answer:1},
  {text:'کدام عدد با نصفِ ۱۲ برابر است؟',options:['۴','۵','۶'],answer:2},
  {text:'در یک آزمون شش‌سؤالی، اگر به پنج سؤال جواب بدهی، چند سؤال نزده است؟',options:['۱','۲','۳'],answer:0},
];
let store,records=[],quizLocked=false,quizBusy=false,studyBusy=false;
const el=(name,text)=>{const node=document.createElement(name);if(text!==undefined)node.textContent=text;return node;};
function formatResult({correct,wrong,blank}){
  return pct.format((correct-wrong/3)/(correct+wrong+blank)*100)+'٪';
}
async function event(type,payload){
  const operationId=crypto.randomUUID(),occurredAt=new Date().toISOString();
  const bytes=new TextEncoder().encode(JSON.stringify([SOURCE,scope.learnerId,scope.tenantId,type,operationId]));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const eventId='evt_'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  return {version:1,eventId,type,source:SOURCE,operationId,occurredAt,scope,payload};
}
async function refresh(){
  const list=[];
  for(let offset=0;offset<=1000;offset+=100){
    const page=await store.list({offset,limit:100});
    list.push(...page);
    if(page.length<100)break;
  }
  records=list.reverse();renderRecords();
}
async function save(type,payload){
  if(!store)throw Error('Storage unavailable');
  if(records.length>=1000)throw Error('Demo limit');
  await store.appendBatch([await event(type,payload)]);
  await refresh();
}
function renderRecords(){
  const study=records.filter(e=>e.type==='study.session-recorded');
  const attempts=records.filter(e=>e.type==='assessment.attempt-recorded');
  $('minutes-total').textContent=fa.format(study.reduce((n,e)=>n+e.payload.minutes,0));
  $('attempt-total').textContent=fa.format(attempts.length);
  $('latest-score').textContent=attempts.length?formatResult(attempts[0].payload):'—';
  const mode=$('journal-filter').value,out=$('journal-rows');
  const listed=records.filter(e=>mode==='all'||e.type.startsWith(mode+'.'));
  out.replaceChildren(...listed.slice(0,100).map(e=>{
    const row=el('li');
    const study=e.type==='study.session-recorded';
    const description=study
      ?'مطالعهٔ '+subjectName[e.payload.subject]+' · '+fa.format(e.payload.minutes)+' دقیقه'
      :'آزمون نمونه · '+formatResult(e.payload);
    row.append(el('b',description),el('small',timestamp.format(new Date(e.occurredAt))));
    return row;
  }));
  $('journal-empty').hidden=listed.length>0;
  $('journal-empty').textContent=records.length?'در این دسته هنوز سابقه‌ای نیست.':'هنوز چیزی ثبت نشده. از بخش امروز یا آزمون شروع کن.';
}
function buildQuestions(){
  $('questions').replaceChildren(...questions.map((q,i)=>{
    const field=el('fieldset');field.className='question';
    field.append(el('legend',fa.format(i+1)+'. '+q.text));
    for(const [j,choice] of [...q.options,'نزده'].entries()){
      const label=el('label');
      if(j===q.options.length)label.className='blank';
      const input=el('input');input.type='radio';input.name='q'+i;input.value=j===q.options.length?'blank':String(j);
      label.append(input,el('span',choice));field.append(label);
    }
    return field;
  }));
}
const picked=()=>questions.map((_,i)=>document.querySelector('[name="q'+i+'"]:checked')?.value??null);
function updateCount(){
  $('review-count').textContent=fa.format(picked().filter(x=>x!==null).length)+' از ۶ بررسی شده';
}
function resetQuiz(){
  if(quizBusy)return;
  quizLocked=false;
  $('quiz-form').reset();
  for(const input of $('questions').querySelectorAll('input'))input.disabled=false;
  $('quiz-result').hidden=true;$('quiz-message').textContent='';
  $('quiz-form').querySelector('[type=submit]').disabled=!store;
  $('example').disabled=false;updateCount();
}
function route(){
  const raw=location.hash.slice(1);
  if(raw==='main')return;
  const selected=['today','practice','journal'].includes(raw)?raw:'today';
  for(const id of ['today','practice','journal'])$('view-'+id).hidden=id!==selected;
  for(const link of document.querySelectorAll('[data-view]')){
    if(link.dataset.view===selected)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
function onlineState(){ $('network-status').textContent=navigator.onLine?'محلی':'آفلاین'; }
function errorText(){
  return records.length>=1000?'ظرفیت سوابق نمونه پر شده است.':'ذخیره نشد. دسترسی مرورگر به فضای محلی را بررسی کن.';
}
buildQuestions();route();onlineState();$('local-date').textContent=day.format(new Date());
addEventListener('hashchange',route);addEventListener('online',onlineState);addEventListener('offline',onlineState);
$('journal-filter').addEventListener('change',renderRecords);
const studySubmit=$('study-form').querySelector('[type=submit]'),quizSubmit=$('quiz-form').querySelector('[type=submit]');
studySubmit.disabled=quizSubmit.disabled=true;
$('questions').addEventListener('change',updateCount);
$('quiz-reset').addEventListener('click',resetQuiz);
$('example').addEventListener('click',()=>{
  if(quizLocked||quizBusy)return;
  questions.forEach((q,i)=>{
    const sample=i===5?'blank':i===4?String((q.answer+1)%q.options.length):String(q.answer);
    document.querySelector('[name="q'+i+'"][value="'+sample+'"]').checked=true;
  });
  $('quiz-message').textContent='نمونه پر شد؛ می‌توانی انتخاب‌ها را عوض کنی.';
  updateCount();
});
$('study-form').addEventListener('submit',async e=>{
  e.preventDefault();
  if(studyBusy||!store)return;
  studyBusy=true;studySubmit.disabled=true;
  const values=new FormData(e.currentTarget);
  try{
    await save('study.session-recorded',{subject:values.get('subject'),minutes:Number(values.get('minutes'))});
    $('study-status').textContent='جلسه در همین مرورگر ذخیره شد.';
  }catch(_){$('study-status').textContent=errorText();}
  finally{studyBusy=false;studySubmit.disabled=false;}
});
$('quiz-form').addEventListener('submit',async e=>{
  e.preventDefault();
  if(quizLocked||quizBusy||!store)return;
  const values=picked(),missing=values.filter(x=>x===null).length;
  if(missing){$('quiz-message').textContent=fa.format(missing)+' سؤال بررسی نشده؛ آن‌ها را جواب بده یا «نزده» را انتخاب کن.';return;}
  const tally={correct:0,wrong:0,blank:0};
  for(const [i,v] of values.entries()){
    if(v==='blank')tally.blank++;else if(Number(v)===questions[i].answer)tally.correct++;else tally.wrong++;
  }
  quizBusy=true;quizSubmit.disabled=true;$('example').disabled=true;
  try{
    await save('assessment.attempt-recorded',tally);
    quizLocked=true;
    for(const input of $('questions').querySelectorAll('input'))input.disabled=true;
    const box=$('quiz-result');
    const score=el('strong',formatResult(tally));score.id='result-score';
    box.replaceChildren(score,el('p',fa.format(tally.correct)+' درست · '+fa.format(tally.wrong)+' غلط · '+fa.format(tally.blank)+' نزده'));
    box.hidden=false;$('quiz-message').textContent='تلاش جداگانه در دفتر سوابق ثبت شد.';
  }catch(_){$('quiz-message').textContent=errorText();}
  finally{quizBusy=false;quizSubmit.disabled=quizLocked;$('example').disabled=quizLocked;}
});
try{
  store=await openDemoEventStore(scope);
  await refresh();
  studySubmit.disabled=quizSubmit.disabled=false;
}catch(_){$('service-error').textContent='فضای محلی در دسترس نیست. در این وضعیت سوابق ثبت نمی‌شوند.';$('service-error').hidden=false;}
if('serviceWorker' in navigator){
  navigator.serviceWorker.register(new URL('../../sw.js',import.meta.url)).catch(()=>{
    if(navigator.onLine)$('network-status').textContent='بدون کش آفلاین';
  });
}
