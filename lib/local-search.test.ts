import {expect,test} from "vitest";
import {localSearch} from "./local-search";
const items=[{id:"a",title:"Dark landing page",url:"https://example.com",host:"example.com",thumb:null,tags:["pages/landing","dark-mode"]}];
test("supported terms search locally; unknown concepts and semantic operators require AI",()=>{
 expect(localSearch(items,"dark mode landing page")).toEqual(["a"]);
 for(const q of ["landing unicorn","landing without dark mode","newest landing page","landing last month"])expect(localSearch(items,q)).toBeNull();
});
