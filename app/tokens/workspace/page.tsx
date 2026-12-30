import {Suspense} from "react";
import {notFound} from "next/navigation";
import {Workspace} from "@/components/workspace";
import {signOut} from "@/app/login/actions";
import seed from "@/db/seed/collectui.json";
import {sampleGraph} from "@/lib/sample-graph";

/** `?sample=1` fills the workspace with the curated collection; `?messages=1` with enough links for a message card. */
type Props={searchParams:Promise<{signout?:string;messages?:string;sample?:string}>};
export default function WorkspaceFixture(props:Props){
  if(process.env.NODE_ENV!=="development")notFound();
  return <main className="h-dvh">
    {/* Next’s dev badge sits over the dock on phones and catches its taps. */}
    <style>{"nextjs-portal { display: none; }"}</style>
    <section aria-label="Workspace preview" className="h-full"><Suspense><Fixture {...props}/></Suspense></section></main>;
}

async function Fixture({searchParams}:Props){
  const {signout,messages,sample}=await searchParams;
  const {items,rootColors}=sampleGraph(seed);
  return <Workspace signOutAction={signout?signOut:undefined} accountId="00000000-0000-0000-0000-000000000001" email="preview@example.com" identity={{provider:"google",account:"preview@example.com"}} library={sample?{itemCount:items.length,items,rootColors,existingTags:[...new Set(["components/buttons",...items.flatMap(item=>item.tags)])]}:{
    itemCount:messages?10:2,existingTags:["motion","motion/scroll"],rootColors:[["motion","var(--color-brand-rust)"]],
    items:[{id:"one",title:"Motion reference",url:"https://example.com/one",host:"example.com",thumb:null,tags:["motion/scroll"]},
      {id:"two",title:"Second reference",url:"https://example.com/two",host:"example.com",thumb:null,tags:["motion"]},
      ...(messages?Array.from({length:8},(_,i)=>({id:`sample-${i}`,title:`Saved reference ${i+3}`,url:`https://example.com/sample-${i}`,host:"example.com",thumb:null,tags:["motion"]})):[])],
  }}/>;
}
