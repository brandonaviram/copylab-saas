'use client'
import { useRef, useState } from 'react'
import { DirectionWorkspace, type WorkspaceActions } from '@/components/DirectionWorkspace'
import type { Direction } from '@/lib/workspace'

const source = 'Share a link. People speak their thoughts. VoiceAlign transcribes the reply and asks a clarifying question when needed. The speaker reviews and edits a clear version before sending. The original transcript stays attached. Replies arrive in one inbox.'
const facts = [{ id: 'F1', quote: 'Share a link.' }, { id: 'F2', quote: 'People speak their thoughts.' }, { id: 'F3', quote: 'The speaker reviews and edits a clear version before sending.' }]
const directions: Direction[] = [
  { id: 'D1', title: 'Room to say more', premise: 'Let people explain their experience in their own words.', headline: 'Give people room to tell you what happened', evidence: ['F2'], uncertainty: 'Will people prefer speaking in this situation?' },
  { id: 'D2', title: 'A clearer reply', premise: 'Let speakers check how their thoughts will reach you.', headline: 'Their words, with a chance to make them clear', evidence: ['F3'], uncertainty: 'Does review make people more comfortable sharing?' },
  { id: 'D3', title: 'An easier invitation', premise: 'Give clients a simple place to start their response.', headline: 'Ask for their thoughts with one link', evidence: ['F1'], uncertainty: 'Will a link fit the existing client conversation?' },
]
export default function Fixture() {
  const fail = useRef(false)
  const failReading = useRef(false)
  const [slow, setSlow] = useState(false)
  const [calls, setCalls] = useState({ imports: 0, reads: 0 })
  async function simulate<T>(data: T): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
    await new Promise(resolve => setTimeout(resolve, slow ? 8000 : 900))
    if (fail.current) { fail.current = false; return { ok: false, error: 'Fixture failure. Your work is preserved.' } }
    return { ok: true, data }
  }
  const actions: WorkspaceActions = {
    importSource: async () => { setCalls(prev => ({ ...prev, imports: prev.imports + 1 })); return simulate({ source, url: 'https://voicealign.xyz/', original: 'Share a link. People speak their thoughts.' }) },
    understand: async (text) => {
      setCalls(prev => ({ ...prev, reads: prev.reads + 1 }))
      if (!text.includes('People speak their thoughts.')) return { ok: false, error: 'Fixture: understanding received stale or missing source text.' }
      if (failReading.current) { failReading.current = false; return { ok: false, error: 'Fixture reading failure. Imported text is preserved.' } }
      return simulate({ product: 'Collect spoken replies that people review before sending.', audience: 'Founders asking users about a recent experience.', facts, question: 'What do people tell you after speaking that a form misses?' })
    },
    directions: async () => simulate(directions),
    draft: async (_brief, direction) => simulate({ draft: { headline: direction.headline, subhead: 'Share a link and let people speak their thoughts.', body: 'VoiceAlign turns spoken input into a clear reply. People can read and edit that version before sending it to your inbox. The original transcript stays attached.', cta: 'Start talking' }, observations: [{ field: 'cta' as const, concern: 'Check that the button starts the promised action.' }] }),
    revise: async (_brief, copy, field, note) => simulate({ field, before: copy[field], after: 'Hear what people wanted to tell you', reason: 'Uses a more direct invitation.', concern: '', note }),
  }
  return <main className="workspace-shell"><header className="workspace-header">Copy Lab · Isolated fixture, no model calls</header>
    <div className="workspace-intro"><h1>Find what you mean to say.</h1><div className="action-row">
      <button className="secondary-button" onClick={() => { fail.current = true }}>Fail next request</button>
      <button className="secondary-button" onClick={() => { failReading.current = true }}>Fail next reading</button>
      <button className="secondary-button" aria-pressed={slow} onClick={() => setSlow(!slow)}>Slow requests: {slow ? 'on' : 'off'}</button>
      <span className="helper">Requests this visit: {calls.imports} imports · {calls.reads} reads</span>
    </div></div>
    <DirectionWorkspace actions={actions} storageKey="copylab-workspace-fixture-v1" /></main>
}
