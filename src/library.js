// Per-origin, device-local media. There is no upload endpoint on the server.
let promise
async function database() {
  if(!promise)promise=new Promise((resolve,reject)=>{
    const open=indexedDB.open('noel-personal',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('keepsakes')
    open.onsuccess=()=>{
      const db=open.result
      db.onversionchange=()=>{db.close();promise=null}
      resolve(db)
    }
    open.onblocked=()=>reject(new Error('Local library blocked'))
    open.onerror=()=>reject(open.error)
  })
  return promise
}
export async function media(key,value) {
  const db=await database()
  return new Promise((resolve,reject)=>{
    const txn=db.transaction('keepsakes',value===undefined?'readonly':'readwrite')
    const store=txn.objectStore('keepsakes')
    const req=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key)
    txn.oncomplete=()=>resolve(req.result)
    txn.onabort=()=>reject(txn.error)
    txn.onerror=()=>reject(txn.error)
  })
}
