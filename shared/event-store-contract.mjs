// Portable schema for the synthetic demo and private event store. No client auth is inferred here.
const KEY=/^[A-Za-z0-9_-]{1,128}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UTC=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const SOURCE='konkurplanner.learn';
const SUBJECTS='biology chemistry math physics geology persian arabic english other'.split(' ');
const has=(raw,re)=>typeof raw==='string'&&re.test(raw);
const count=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(v,keys)=>!!v&&typeof v==='object'&&
  [Object.prototype,null].includes(Object.getPrototypeOf(v))&& Reflect.ownKeys(v).length===keys.length&&
  keys.every(k=>{const d=Object.getOwnPropertyDescriptor(v,k);return !!d&&d.enumerable&&Object.hasOwn(d,'value');});
export const storeError=code=>Object.assign(new Error(code),{code});
const reject=code=>{throw storeError(code);};
function scopeOf(raw){
  if(!exact(raw,['learnerId','tenantId'])||!has(raw.learnerId,UUID)||!(raw.tenantId===null||has(raw.tenantId,KEY)))reject('INVALID_EVENT_SCOPE');
  return Object.freeze({learnerId:raw.learnerId,tenantId:raw.tenantId});
}
async function toRecord(event,scope){
  if(!exact(event,['version','eventId','type','source','operationId','occurredAt','scope','payload']))reject('INVALID_EVENT_ENVELOPE');
  const {version,type,source,operationId,occurredAt,eventId}=event;
  if(version!==1||source!==SOURCE||!has(operationId,KEY))reject('INVALID_EVENT_ENVELOPE');
  const inputScope=scopeOf(event.scope);
  if(inputScope.learnerId!==scope.learnerId||inputScope.tenantId!==scope.tenantId)reject('EVENT_SCOPE_MISMATCH');
  if(!has(occurredAt,UTC))reject('INVALID_EVENT_TIME');
  const date=new Date(occurredAt);
  if(!Number.isFinite(date.getTime())||date.toISOString()!==occurredAt)reject('INVALID_EVENT_TIME');
  let payload;
  if(type==='study.session-recorded'){
    if(!exact(event.payload,['subject','minutes']))reject('INVALID_EVENT_PAYLOAD');
    const {subject,minutes}=event.payload;
    if(!SUBJECTS.includes(subject)||!count(minutes,1,1440))reject('INVALID_EVENT_PAYLOAD');
    payload={subject,minutes};
  }else if(type==='assessment.attempt-recorded'){
    if(!exact(event.payload,['correct','wrong','blank']))reject('INVALID_EVENT_PAYLOAD');
    const {correct,wrong,blank}=event.payload;
    if(![correct,wrong,blank].every(v=>count(v,0,500))||!count(correct+wrong+blank,1,500))reject('INVALID_EVENT_PAYLOAD');
    payload={correct,wrong,blank};
  }else reject('UNKNOWN_EVENT_TYPE');
  const framed=JSON.stringify([SOURCE,scope.learnerId,scope.tenantId,type,operationId]);
  const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(framed));
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(eventId!=='evt_'+hash)reject('EVENT_ID_MISMATCH');
  return {id:eventId,occurredAt,canonical:JSON.stringify({version,eventId,type,source,operationId,occurredAt,scope,payload})};
}
// Driver's append must apply all fully validated records in one transaction or none.
export function bindEventStore(driver,authorizedScope){
  const scope=scopeOf(authorizedScope),key=JSON.stringify([scope.tenantId,scope.learnerId]);let closed=false;
  const ensureOpen=()=>{if(closed)reject('EVENT_STORE_CLOSED');};
  return Object.freeze({
    async appendBatch(events){
      ensureOpen();
      if(!Array.isArray(events)||events.length<1||events.length>100)reject('INVALID_EVENT_BATCH');
      const records=await Promise.all(Array.from(events,event=>toRecord(event,scope)));
      ensureOpen();
      return driver.append(key,records);
    },
    async list({offset=0,limit=100}={}){
      ensureOpen();
      if(!count(offset,0,1000000)||!count(limit,1,100))reject('INVALID_EVENT_PAGE');
      return (await driver.list(key,offset,limit)).map(row=>JSON.parse(row));
    },
    close(){if(!closed){closed=true;driver.close();}},
  });
}
