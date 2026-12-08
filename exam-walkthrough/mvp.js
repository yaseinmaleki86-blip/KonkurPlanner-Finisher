'use strict';
const id=x=>document.getElementById(x),set=(x,s)=>{id(x).textContent=s;};
const KEY='kp-demo-synthetic-case-050';
const fmt=new Intl.NumberFormat('fa-IR',{useGrouping:false});
const percent=new Intl.NumberFormat('fa-IR',{minimumFractionDigits:2,maximumFractionDigits:2});
const pages=[
  ['پیشنهاد واضح برای سؤال ۱۸','در این مثال ثابت، گزینهٔ ۲ تیک خورده. تا تأیید نکنی، ثبت نمی‌شود.','سؤال ۱۸ · ۱ ◻  ۲ ✓  ۳ ◻  ۴ ◻'],
  ['علامت مبهم برای سؤال ۱۹','خط‌خوردگی جواب قطعی نیست. یکی از گزینه‌ها را خودت انتخاب کن؛ برنامه حدس نمی‌زند.','سؤال ۱۹ · ۱ ×  ۲ ◻  ۳ ◻  ۴ ◻'],
  ['نزدهٔ صریح برای سؤال ۲۰','نزده فقط وقتی ثبت می‌شود که مشخصاً آن را انتخاب کنی.','سؤال ۲۰ · بدون گزینهٔ انتخاب‌شده'],
  ['کارنامه آمادهٔ محاسبه است','سؤال ۲۱ باطل است و در شمار سؤال‌های قابل‌نمره نمی‌آید.',''],
  ['مسیر نمونه کامل شد','می‌توانی صفحه را دوباره باز کنی؛ این وضعیت فقط روی همین مرورگر ذخیره شده است.','']
];
function valid(x){
  return x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===2&&
    Object.hasOwn(x,'step')&&Object.hasOwn(x,'manual')&&Number.isInteger(x.step)&&x.step>=0&&x.step<=4&&
    (x.step<2?x.manual===null:Number.isInteger(x.manual)&&x.manual>=1&&x.manual<=4);
}
let state={step:0,manual:null};
try{const old=JSON.parse(localStorage.getItem(KEY));if(valid(old))state=old;}catch(_){}
function add(label,action){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);
  id('actions').append(b);
}
function store(x){
  state=x;
  try{localStorage.setItem(KEY,JSON.stringify(x));set('feedback','پیشرفت در همین مرورگر ذخیره شد.');}
  catch(_){set('feedback','ذخیرهٔ مرورگر در دسترس نیست؛ این پیشرفت پس از خروج نمی‌ماند.');}
  draw();
}
function draw(){
  const {step,manual}=state,[title,note,paper]=pages[step];
  set('progress','مرحلهٔ '+fmt.format(Math.min(step+1,4))+' از ۴');
  set('step',title);set('note',note);set('paper',paper);id('paper').hidden=!paper;
  id('actions').replaceChildren();
  if(step===0)add('تأیید گزینهٔ ۲',()=>store({step:1,manual:null}));
  if(step===1)for(let i=1;i<=4;i++)add('ثبت دستی گزینهٔ '+fmt.format(i),()=>store({step:2,manual:i}));
  if(step===2)add('ثبت صریح «نزده»',()=>store({step:3,manual}));
  if(step===3)add('محاسبهٔ کارنامهٔ نمونه',()=>store({step:4,manual}));
  id('card').hidden=step!==4;
  id('summary').replaceChildren();
  if(step===4){
    const correct=manual===1?2:1,wrong=manual===1?0:1;
    set('percent',percent.format(100*(3*correct-wrong)/9)+'٪');
    for(const s of ['صحیح: '+fmt.format(correct),'غلط: '+fmt.format(wrong),'نزده: ۱','باطل: ۱','قابل‌نمره: ۳']){
      const li=document.createElement('li');li.textContent=s;id('summary').append(li);
    }
  }
}
id('reset').addEventListener('click',()=>{state={step:0,manual:null};try{localStorage.removeItem(KEY);}catch(_){}set('feedback','دموی نمونه از نو شروع شد.');draw();});
draw();
