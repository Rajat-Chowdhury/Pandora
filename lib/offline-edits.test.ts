import {expect,test} from "vitest";
import {overlayEdits,type ResourceEdit} from "./offline-edits";
const items=[{id:"a",title:"Original",url:"https://example.com",host:"example.com",thumb:null,tags:["motion"]},{id:"b",title:"Other",url:"https://other.test",host:"other.test",thumb:null,tags:[]}];
const edit=(field:ResourceEdit["field"],value:ResourceEdit["value"],at="2026-10-24T00:00:00Z",id="a"):ResourceEdit=>({account:"owner",id,item:"a",field,value,at});
test("overlays order each field and connection deterministically without changing the server snapshot",()=>{
 const edits=[edit("title","Latest","2026-10-24T00:01:00Z"),edit("title","Older"),edit("note","Offline note"),edit("connection",{other:"b",linked:true})];
 const result=overlayEdits(items,[],edits);
 expect(result.items[0]).toMatchObject({title:"Latest",note:"Offline note"});
 expect(result.links).toEqual([{source:"a",target:"b"}]);
 expect(items[0].title).toBe("Original");
 expect(overlayEdits(items,[],[edit("title","A",undefined,"a"),edit("title","B",undefined,"b")]).items[0].title).toBe("B");
});
test("deletions remove their edges and later edits do not resurrect an item",()=>{
 expect(overlayEdits(items,[{source:"a",target:"b"}],[edit("delete",true),edit("title","Must not resurrect","2026-10-24T00:01:00Z")])).toEqual({items:[items[1]],links:[]});
});
