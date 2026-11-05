import {Suspense} from "react";
import {notFound} from "next/navigation";
import {Workspace} from "@/components/workspace";
import {signOut} from "@/app/login/actions";

export default async function WorkspaceFixture({searchParams}:{searchParams:Promise<{signout?:string;messages?:string}>}){
  if(process.env.NODE_ENV!=="development")notFound();
  const {signout,messages}=await searchParams;
  return <main className="h-dvh"><Suspense><Workspace signOutAction={signout?signOut:undefined} accountId="00000000-0000-0000-0000-000000000001" email="preview@example.com" library={{
    itemCount:messages?10:2,existingTags:["motion","motion/scroll"],rootColors:[["motion","var(--color-brand-rust)"]],
    items:[{id:"one",title:"Motion reference",url:"https://example.com/one",host:"example.com",thumb:null,tags:["motion/scroll"]},
      {id:"two",title:"Second reference",url:"https://example.com/two",host:"example.com",thumb:null,tags:["motion"]},
      ...(messages?Array.from({length:8},(_,i)=>({id:`sample-${i}`,title:`Saved reference ${i+3}`,url:`https://example.com/sample-${i}`,host:"example.com",thumb:null,tags:["motion"]})):[])],
  }}/></Suspense></main>;
}
