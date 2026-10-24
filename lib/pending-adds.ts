// Offline URLs are separate account-scoped entries; acknowledgement follows a successful save.
const prefix=(account?:string)=>`pandora:pending-adds:v3:${account??"demo"}:`;
export function readQueued(account?:string):string[] {
  try {return Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter((key):key is string=>!!key&&key.startsWith(prefix(account))).flatMap(key=>{const value=localStorage.getItem(key);return value?[value]:[];});} catch {return [];}
}
export function queueAdd(url:string,account?:string) {
  try {if(readQueued(account).length>=200)return false;localStorage.setItem(prefix(account)+encodeURIComponent(url),url);return true;} catch {return false;}
}
export function acknowledgeAdd(url:string,account?:string){try{localStorage.removeItem(prefix(account)+encodeURIComponent(url));}catch{/* Leave the entry for an idempotent retry. */}}
