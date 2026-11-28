'use client'
import { useState } from 'react'
import { GeneratorForm } from '@/components/GeneratorForm'
import type { generateCopy } from '@/app/actions'
export default function Fixture() {
 const [mode,setMode]=useState('success')
 const generate: typeof generateCopy = async () => {
  await new Promise(resolve=>setTimeout(resolve,8000))
  if(mode==='error') return {success:false,error:'Fixture request failed.'}
  const data=Array.from({length:mode==='partial'?2:3},(_,i)=>({headline:`Fixture headline ${i+1}`,subhead:'Supported details belong here.',body:'A readable synthetic paragraph for testing layout and clipboard behavior.',cta:'Try the demo',alt_headline:'Another grounded direction',principles_used:{law:'specificity',play:'enemy_naming',voice:'quiet_part_out_loud'}}))
  return {success:true,data,partial:mode==='partial',message:mode==='partial'?'Generated 2 of 3 variants. Some requests failed.':undefined}
 }
 return <main className="workspace-shell"><header className="workspace-header">Local fixtures (no model calls) <select aria-label="Fixture outcome" value={mode} onChange={e=>setMode(e.target.value)}><option>success</option><option>partial</option><option>error</option></select></header><GeneratorForm generate={generate}/></main>
}
