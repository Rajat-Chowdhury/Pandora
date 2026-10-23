import {expect,test} from "vitest";
import {TabStore} from "./tab-sync";
test("mirrored fields converge, hydrate new tabs and do not echo received edits",()=>{
  const a=new TabStore("a"),b=new TabStore("b");let sent=0;
  a.send=m=>{sent++;b.receive(m);}; b.send=m=>{sent++;a.receive(m);};
  a.read("draft","");b.read("draft","");a.write("draft","hello");
  expect(b.read("draft","")).toBe("hello");expect(sent).toBe(1);
  b.write("draft","latest");expect(a.read("draft","")).toBe("latest");
  const c=new TabStore("c");a.send=m=>c.receive(m);a.receive({type:"hello"});
  expect(c.read("draft","")).toBe("latest");
  c.receive({type:"state",fields:[["draft",{clock:1,sender:"z",value:"stale"}]]});
  expect(c.read("draft","")).toBe("latest");
});

test("an existing URL filter snapshot replaces a late tab's untouched defaults",()=>{
  const a=new TabStore("account"),b=new TabStore("account");
  a.read("filters",{tags:false});b.read("filters",{tags:true});
  a.connect(message=>b.receive(message));a.receive({type:"hello"});
  expect(b.read("filters",{tags:true})).toEqual({tags:false});
});
