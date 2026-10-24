import type { GraphItem } from "./graph";

export type ResourceEdit={id:string;account:string;item:string;field:"title"|"note"|"favorite"|"tags"|"connection"|"delete";value:string|boolean|string[]|{other:string;linked:boolean};at:string};
export const editOrder=(a:ResourceEdit,b:ResourceEdit)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id);

/** Pending edits remain visible until the server acknowledges them. No deleted item is recreated. */
export function overlayEdits(items:GraphItem[],links:{source:string;target:string}[],edits:ResourceEdit[]) {
  const byId=new Map(items.map(item=>[item.id,{...item}]));
  const edges=new Map(links.map(link=>[[link.source,link.target].sort().join(":"),link]));
  for(const edit of [...edits].sort(editOrder)) {
    const item=byId.get(edit.item);
    if(!item)continue;
    if(edit.field==="delete")byId.delete(edit.item);
    else if(edit.field==="connection") {
      const value=edit.value as {other:string;linked:boolean};
      const [source,target]=[edit.item,value.other].sort();
      if(value.linked)edges.set(`${source}:${target}`,{source,target});else edges.delete(`${source}:${target}`);
    } else Object.assign(item,{[edit.field]:edit.value});
  }
  return {items:[...byId.values()],links:[...edges.values()].filter(link=>byId.has(link.source)&&byId.has(link.target))};
}

let database:Promise<IDBDatabase>|undefined;
function open() {
  return database??=new Promise((resolve,reject)=>{
    const request=indexedDB.open("pandora-offline",1);
    request.onupgradeneeded=()=>{const store=request.result.createObjectStore("edits",{keyPath:"id"});store.createIndex("account","account");};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>{database=undefined;reject(request.error);};
  });
}
export async function readEdits(account:string):Promise<ResourceEdit[]> {
  const db=await open();
  return new Promise((resolve,reject)=>{
    const request=db.transaction("edits").objectStore("edits").index("account").getAll(account);
    request.onsuccess=()=>resolve((request.result as ResourceEdit[]).sort(editOrder));request.onerror=()=>reject(request.error);
  });
}
export async function storeEdits(edits:ResourceEdit[]) {
  if(!edits.length)return;
  const db=await open();
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction("edits","readwrite"),store=tx.objectStore("edits");
    const count=store.index("account").count(edits[0].account);
    count.onsuccess=()=>{if(count.result+edits.length>500){tx.abort();return;}for(const edit of edits)store.put(edit);};
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(new Error("Offline queue is full or storage is unavailable. Keep this draft and retry."));tx.onerror=()=>reject(tx.error);
  });
}
export async function removeEdit(id:string) {
  const db=await open();
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction("edits","readwrite");tx.objectStore("edits").delete(id);
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
  });
}
