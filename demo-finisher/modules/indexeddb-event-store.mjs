// Separate synthetic demo storage. No login data, backend, sync or private records.
import {bindEventStore,storeError} from '../../shared/event-store-contract.mjs';

export async function openDemoEventStore(scope){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('kp-finisher-demo-events-v1',1);
    let blocked=false;
    req.onupgradeneeded=()=>{
      if(blocked){req.transaction.abort();return;}
      const store=req.result.createObjectStore('events',{keyPath:['scope','id']});
      store.createIndex('ordered',['scope','occurredAt','id']);
    };
    req.onblocked=()=>{blocked=true;reject(storeError('EVENT_STORE_BLOCKED'));};
    req.onsuccess=()=>{if(blocked)req.result.close();else resolve(req.result);};
    req.onerror=()=>reject(req.error);
  });
  db.onversionchange=()=>db.close();
  try{
    return bindEventStore({
      append(scopeKey,records){
        return new Promise((resolve,reject)=>{
          const tx=db.transaction('events','readwrite'),store=tx.objectStore('events');
          let inserted=0,error=null,next=0;
          tx.oncomplete=()=>resolve({inserted,duplicates:records.length-inserted});
          tx.onabort=()=>reject(error||tx.error||storeError('EVENT_STORE_ABORTED'));
          function push(){
            if(next===records.length)return;
            const row=records[next++],req=store.get([scopeKey,row.id]);
            req.onsuccess=()=>{
              if(req.result){
                if(req.result.canonical!==row.canonical){
                  error=storeError('EVENT_DUPLICATE_CONFLICT');tx.abort();return;
                }
                push();
              }else{
                const write=store.add({...row,scope:scopeKey});
                write.onsuccess=()=>{inserted++;push();};
              }
            };
          }
          push();
        });
      },
      list(scopeKey,offset,limit){
        return new Promise((resolve,reject)=>{
          const tx=db.transaction('events','readonly');
          const range=IDBKeyRange.bound([scopeKey,'',''],[scopeKey,'\uffff','\uffff']);
          const scan=tx.objectStore('events').index('ordered').openCursor(range);
          let skip=offset;const output=[];
          tx.oncomplete=()=>resolve(output);
          tx.onabort=()=>reject(tx.error||storeError('EVENT_STORE_ABORTED'));
          scan.onsuccess=()=>{
            const cursor=scan.result;
            if(!cursor)return;
            if(skip){const by=skip;skip=0;cursor.advance(by);return;}
            output.push(cursor.value.canonical);
            if(output.length<limit)cursor.continue();
          };
        });
      },
      close(){db.close();},
    },scope);
  }catch(e){db.close();throw e;}
}
