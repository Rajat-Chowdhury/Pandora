import {Suspense} from "react";
import {notFound} from "next/navigation";
import {Workspace} from "@/components/workspace";

export default function WorkspaceFixture(){
  if(process.env.NODE_ENV!=="development")notFound();
  return <main className="h-dvh"><Suspense><Workspace accountId="00000000-0000-0000-0000-000000000001" email="preview@example.com" library={{
    itemCount:2,existingTags:["motion","motion/scroll"],rootColors:[["motion","var(--workspace-coral)"]],
    items:[{id:"one",title:"Motion reference",url:"https://example.com/one",host:"example.com",thumb:null,tags:["motion/scroll"]},
      {id:"two",title:"Second reference",url:"https://example.com/two",host:"example.com",thumb:null,tags:["motion"]}],
  }}/></Suspense></main>;
}
