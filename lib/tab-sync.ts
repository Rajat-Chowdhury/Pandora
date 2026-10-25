export type TabField = { value: unknown; clock: number; sender: string };
type Message = { type: "hello" | "refresh" } | { type: "state"; fields: [string, TabField][] };

/** In-memory, account-scoped last-writer-wins fields; drafts never enter persistent storage. */
export class TabStore {
  private fields = new Map<string,TabField>();
  private listeners = new Set<()=>void>();
  private clock=0;
  send?: (message:Message)=>void;
  constructor(private sender:string) {}
  identify(sender:string){this.sender=sender;}
  connect(send:(message:Message)=>void){this.send=send;}
  disconnect(){this.send=undefined;}
  read<T>(key:string,initial:T):T {
    if(!this.fields.has(key)) this.fields.set(key,{value:initial,clock:0,sender:this.sender});
    return this.fields.get(key)!.value as T;
  }
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
  write<T>(key:string,value:T) {
    if(Object.is(this.fields.get(key)?.value,value))return;
    const field={value,clock:++this.clock,sender:this.sender};
    this.fields.set(key,field);this.emit();this.send?.({type:"state",fields:[[key,field]]});
  }
  receive(message:Message) {
    if(!message || typeof message!=="object")return;
    if(message.type==="hello") return this.send?.({type:"state",fields:[...this.fields]});
    if(message.type!=="state" || !Array.isArray(message.fields) || message.fields.length>100)return;
    let changed=false;
    for(const entry of message.fields) {
      if(!Array.isArray(entry) || entry.length!==2)continue;
      const [key,field]=entry;
      if(typeof key!=="string" || !field || !Number.isSafeInteger(field.clock) || field.clock<0 || typeof field.sender!=="string")continue;
      this.clock=Math.max(this.clock,field.clock);
      const old=this.fields.get(key);
      // A late tab's untouched defaults yield to the existing tab's snapshot, including URL filters.
      if(!old || (old.clock===0 && field.clock===0) || field.clock>old.clock || (field.clock===old.clock && field.sender>old.sender)) {this.fields.set(key,field);changed=true;}
    }
    if(changed)this.emit();
  }
  private emit(){for(const listener of this.listeners)listener();}
}

export function refreshWorkspace(router:{refresh:()=>void}) {
  if(navigator.onLine)router.refresh();
  window.dispatchEvent(new Event("pandora:workspace-changed"));
}
