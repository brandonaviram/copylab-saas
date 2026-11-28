'use client'

import { useEffect, useRef, useState } from 'react'
import * as live from '@/app/workspace-actions'
import { acceptRevision, copyText, emptyProject, fields, restoreProject, type Project, type Brief, type Field, type Draft } from '@/lib/workspace'

export type WorkspaceActions = typeof live
const labels: Record<Field, string> = { headline: 'Headline', subhead: 'Supporting line', body: 'Body', cta: 'Call to action' }
const now = () => new Date().toISOString()
function record(project: Project, kind: string, detail: string, before?: string, after?: string): Project {
  return { ...project, events: [...project.events, { at: now(), kind, detail, ...(before !== undefined ? { before } : {}), ...(after !== undefined ? { after } : {}) }].slice(-300) }
}
function checkpoint(project: Project, label: string): Project {
  if (!project.draft) return project
  const last = project.versions[project.versions.length - 1]
  if (last && JSON.stringify(last.draft) === JSON.stringify(project.draft) && JSON.stringify(last.context) === JSON.stringify(project.context)) return project
  return { ...project, versions: [...project.versions, { id: crypto.randomUUID(), at: now(), label, draft: { ...project.draft }, context: project.context }].slice(-100) }
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a'); link.href = url; link.download = name; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function SourceProgress({ phase }: { phase: 'fetching' | 'reading' }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    setElapsed(0)
    const start = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [phase])
  return <div className="source-progress">
    <div className="reading-art" aria-hidden="true"><div className="reading-page"><i /><i /><i /><i /><span /></div></div>
    <h3>{phase === 'fetching' ? 'A closer look at your website.' : 'Finding the story in your page.'}</h3>
    <p>{phase === 'fetching' ? 'Opening the page and gathering its text.' : 'Reading what it does, who it helps, and the details that support it.'}</p>
    <ol className="reading-stages">
      <li data-state={phase === 'fetching' ? 'active' : 'complete'}><span aria-hidden="true">{phase === 'reading' ? '✓' : '1'}</span>Gather page text</li>
      <li data-state={phase === 'reading' ? 'active' : 'waiting'}><span aria-hidden="true">2</span>Understand the offer</li>
      <li data-state="waiting"><span aria-hidden="true">3</span>Your brief, ready to review</li>
    </ol>
    <p className="reading-time">{elapsed >= 20 ? `Still reading carefully · ${elapsed}s` : 'Your brief will appear here automatically.'}</p>
  </div>
}

export function DirectionWorkspace({ actions = live, storageKey = 'copylab-project-v1' }: { actions?: WorkspaceActions; storageKey?: string }) {
  const [project, setProject] = useState<Project>(emptyProject)
  const [tab, setTab] = useState<'source' | 'directions' | 'draft'>('source')
  const [hydrated, setHydrated] = useState(false)
  const [savingBlocked, setSavingBlocked] = useState(false)
  const [saveStatus, setSaveStatus] = useState('Opening project…')
  const [status, setStatus] = useState('Start with a page, or paste the copy you want to improve.')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sourcePhase, setSourcePhase] = useState<'fetching' | 'reading' | null>(null)
  const [sourceRetry, setSourceRetry] = useState(false)
  const [sourceOpen, setSourceOpen] = useState(false)
  const [readVersion, setReadVersion] = useState(0)
  const [url, setUrl] = useState('')
  const [field, setField] = useState<Field>('headline')
  const [note, setNote] = useState('')
  const [newProjectPrompt, setNewProjectPrompt] = useState(false)
  const [importedProject, setImportedProject] = useState<Project | null>(null)
  const projectFile = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const stageAnchor = useRef<HTMLElement>(null)
  const previousTab = useRef(tab)
  useEffect(() => {
    if (previousTab.current === tab) return
    previousTab.current = tab
    stageAnchor.current?.focus({ preventScroll: true })
    stageAnchor.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }, [tab])
  const editStart = useRef<{ field: Field; before: string } | null>(null)
  const p = project

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const restored = restoreProject(JSON.parse(saved)); setProject(restored); setUrl(restored.sourceUrl)
        setTab(restored.draft ? 'draft' : restored.directions.length ? 'directions' : 'source')
        setStatus('Your project is restored. Continue where you left off.')
      }
    } catch {
      setSavingBlocked(true); setSaveStatus('Saved data could not be opened. It has not been overwritten.')
    }
    setHydrated(true)
  }, [storageKey])
  useEffect(() => {
    if (!hydrated || savingBlocked) return
    try { localStorage.setItem(storageKey, JSON.stringify(project)); setSaveStatus('Saved in this browser') }
    catch { setSaveStatus('Could not save in this browser. Download your project to keep it.') }
  }, [project, hydrated, savingBlocked, storageKey])

  function changeBrief(key: keyof Omit<Brief, 'facts'>, value: string) {
    setProject(prev => ({ ...prev, brief: { ...prev.brief, [key]: value }, confirmed: false, directions: [], selected: '', proposal: null }))
  }
  async function task(message: string, work: () => Promise<void>) {
    if (pending.current) return
    pending.current = true; setBusy(true); setFailed(false); setStatus(message)
    try { await work() } catch (error) { setFailed(true); setStatus(error instanceof Error ? error.message : 'Something went wrong. Your work is preserved.') }
    finally { pending.current = false; setBusy(false); setSourcePhase(null) }
  }
  function result<T>(response: { ok: true; data: T } | { ok: false; error: string }): T {
    if (!response.ok) throw new Error(response.error)
    return response.data
  }
  async function understandText(source: string) {
    setSourcePhase('reading'); setSourceRetry(true)
    setStatus('Reading your page and finding the useful facts…')
    const understanding = result(await actions.understand(source))
    setProject(prev => record({ ...prev, brief: { ...prev.brief, ...understanding }, confirmed: false, directions: [], selected: '', proposal: null }, 'source-reviewed', 'Source quotes matched to page text. Product and audience are interpretations.'))
    setSourceRetry(false); setReadVersion(version => version + 1)
    setStatus('Check the offer and audience, then answer the question if it helps. Source quotes are matched to the supplied text.')
  }
  async function importAndUnderstand() {
    await task('Opening your website…', async () => {
      setSourcePhase('fetching'); setSourceRetry(false)
      const address = url.trim()
      const imported = result(await actions.importSource(/^[a-z][a-z\d+.-]*:/i.test(address) ? address : `https://${address}`))
      setProject(prev => record({ ...prev, source: imported.source, sourceUrl: imported.url, original: !prev.original || prev.original === prev.source || prev.sourceUrl !== imported.url ? imported.original || imported.source : prev.original, confirmed: false, directions: [], selected: '', proposal: null, brief: { ...prev.brief, facts: [], product: '', audience: '', question: '' } }, 'source-imported', imported.url))
      setUrl(imported.url)
      await understandText(imported.source)
    })
  }
  async function readSource() {
    await task('Reading the source and finding the useful facts…', async () => {
      if (!p.original) setProject(prev => ({ ...prev, original: prev.source }))
      await understandText(p.source)
    })
  }
  async function getDirections() {
    await task('Developing three different reasons to care…', async () => {
      const directions = result(await actions.directions(p.brief, p.original || p.source))
      setProject(prev => record({ ...checkpoint(prev, 'Before new directions'), directions, selected: '', proposal: null }, 'directions-generated', directions.map(d => `${d.title}: ${d.premise}`).join('\n')))
      setTab('directions'); setStatus('Choose the idea you want to develop. These are hypotheses, not ranked winners.')
    })
  }
  async function getDraft() {
    const direction = p.directions.find(d => d.id === p.selected)
    if (!direction) return
    await task('Writing a draft around your selected idea…', async () => {
      const response = result(await actions.draft(p.brief, direction, p.original || p.source))
      setProject(prev => checkpoint(record({ ...checkpoint(prev, 'Before new draft'), ...response, context: { brief: p.brief, direction, original: p.original || p.source, sourceUrl: p.sourceUrl }, proposal: null, preference: '', preferenceReason: '', ready: false }, 'draft-generated', direction.title), `Draft: ${direction.title}`))
      setTab('draft'); setStatus('Your draft is ready to edit. Compare it with the original and review the claims.')
    })
  }
  async function getRevision() {
    if (!p.draft || !p.context) return
    await task(`Trying your note on the ${labels[field].toLowerCase()}…`, async () => {
      const proposal = result(await actions.revise({ ...p.context!.brief, guidance: p.brief.guidance }, p.draft!, field, note, p.context!.original))
      setProject(prev => record({ ...prev, proposal }, 'revision-requested', note, proposal.before, proposal.after))
      setStatus('A revision is ready below. Your working draft has not changed.')
    })
  }
  function editDraft(key: Field, value: string) {
    setProject(prev => ({ ...prev, draft: { ...prev.draft!, [key]: value }, preference: '', preferenceReason: '', ready: false,
      observations: prev.observations.filter(o => o.field !== key) }))
  }
  function finishEdit(key: Field) {
    const start = editStart.current; editStart.current = null
    if (start?.field === key && p.draft && start.before !== p.draft[key]) {
      setProject(prev => checkpoint(record(prev, 'manual-edit', labels[key], start.before, prev.draft![key]), `Edited ${labels[key].toLowerCase()}`))
    }
  }
  function exportProject() {
    const updated = record(p, 'project-exported', 'Portable project downloaded; no publishing or conversion outcome inferred.')
    setProject(updated); download('copylab-project.json', JSON.stringify(updated, null, 2), 'application/json')
    setStatus('Project downloaded with source, choices, revisions and feedback.')
  }
  const draftContextReady = p.confirmed && !!p.selected
  const shownOriginal = tab === 'draft' && p.context ? p.context.original : p.original || p.source
  const shownBrief = tab === 'draft' && p.context ? p.context.brief : p.brief
  const shownUrl = tab === 'draft' && p.context ? p.context.sourceUrl : p.sourceUrl

  return <div className="direction-workspace">
    <div className="project-toolbar"><p role="status">{saveStatus}</p><div>
      <button disabled={!hydrated || busy} onClick={exportProject}>Download project</button>
      <button disabled={!hydrated || busy} onClick={() => projectFile.current?.click()}>Open project</button>
      <input type="file" accept=".json,application/json" ref={projectFile} className="sr-only" tabIndex={-1} aria-label="Open a saved Copylab project" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = ''
        if (!file) return
        try {
          setImportedProject(restoreProject(JSON.parse(await file.text()))); setFailed(false)
          setStatus('Saved project read. Confirm below to replace the project in this browser.')
        } catch { setFailed(true); setStatus('That file is not a valid Copylab project. Your current work is unchanged.') }
      }} />
      <button disabled={!hydrated || busy} onClick={() => setNewProjectPrompt(!newProjectPrompt)}>New project</button>
    </div></div>
    {importedProject && <div className="project-notice">Open this saved project? Download your current project first if you want to keep both.
      <button disabled={busy} onClick={() => { setProject(importedProject); setUrl(importedProject.sourceUrl); setTab(importedProject.draft ? 'draft' : importedProject.directions.length ? 'directions' : 'source'); setImportedProject(null); setSavingBlocked(false); setStatus('Saved project opened.'); setFailed(false) }}>Open saved project</button>
      <button onClick={() => setImportedProject(null)}>Keep current project</button>
    </div>}
    {newProjectPrompt && <div className="project-notice">Download this project first if you want to keep it. Starting over replaces this browser’s saved project.
      <button disabled={busy} onClick={() => { setProject(emptyProject()); setUrl(''); setTab('source'); setSavingBlocked(false); setNewProjectPrompt(false); setStatus('Ready for a new page.'); setFailed(false) }}>Start a new project</button>
      <button onClick={() => setNewProjectPrompt(false)}>Keep working</button>
    </div>}
    <nav ref={stageAnchor} tabIndex={-1} className="workspace-steps" aria-label="Writing steps">
      {(['source', 'directions', 'draft'] as const).map((step, i) => <button key={step} aria-current={tab === step ? 'step' : undefined}
        disabled={busy || !hydrated || (step === 'directions' && !p.directions.length) || (step === 'draft' && !p.draft)} onClick={() => { setTab(step); setFailed(false); setStatus(step === 'source' ? 'Review your source and brief.' : step === 'directions' ? 'Choose the idea you want to develop.' : 'Edit your draft, or try a change to one passage.') }}><span>0{i + 1}</span>{step === 'source' ? 'Understand' : step === 'directions' ? 'Choose an idea' : 'Make it yours'}</button>)}
    </nav>
    <div className="workspace-message" role="status" aria-live="polite" data-error={failed} data-busy={busy}>
      {busy && <span className="activity-dot" aria-hidden="true" />}<span>{status}</span>
      {failed && sourceRetry && <button className="text-link" onClick={readSource}>Try reading again</button>}
    </div>

    {tab === 'source' ? <div className="source-grid">
      <section className="workspace-panel"><div className="panel-heading"><span className="eyebrow">The starting point</span><h2>Your current page</h2></div>
        <fieldset disabled={busy || !hydrated}>
          <label htmlFor="page-url">Landing-page URL</label>
          <form onSubmit={e => { e.preventDefault(); importAndUnderstand() }} className="url-row">
            <input id="page-url" className="input-field" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" value={url} onChange={e => setUrl(e.target.value)} placeholder="your-website.com" required maxLength={2048} />
            <button className="btn-primary website-submit" type="submit" disabled={!url.trim()}>{sourcePhase ? <><span className="button-spinner" aria-hidden="true" />{sourcePhase === 'fetching' ? 'Opening…' : 'Reading…'}</> : <>Get started <span aria-hidden="true">↗</span></>}</button>
          </form>
          <p className="helper">Add your website. We’ll read it and build your brief.</p>
          <details className="source-details source-input-details" open={sourceOpen} onToggle={e => setSourceOpen(e.currentTarget.open)}><summary>{p.source ? 'View or edit page text' : 'Or paste page text'}</summary>
          <label htmlFor="source-copy">Page text</label>
          <textarea id="source-copy" className="input-field source-text" rows={12} maxLength={24000} value={p.source} onChange={e => setProject(prev => ({ ...prev, source: e.target.value, sourceUrl: '', confirmed: false, directions: [], selected: '', proposal: null, brief: { ...prev.brief, facts: [], product: '', audience: '', question: '' } }))} placeholder="Include what it does, how it works, and the copy you want to improve." />
          <p className="helper">Public page text is sent to the writing model. If anything is missing, add it here.</p>
          <button className="secondary-button" disabled={p.source.trim().length < 80} onClick={readSource}>{p.brief.facts.length ? 'Update understanding' : 'Use this text'}</button>
          </details>
          <details className="source-details"><summary>Original copy for comparison</summary><label htmlFor="original-copy">Choose a passage</label><p className="helper">We suggest the headline, opening paragraph and first link when available. Edit the passage to match what you want to improve.</p>
            <textarea id="original-copy" className="input-field" rows={7} maxLength={24000} value={p.original} onChange={e => setProject(prev => ({ ...prev, original: e.target.value, preference: '', preferenceReason: '', ready: false }))} />
          </details>
        </fieldset>
      </section>
      <section className="workspace-panel understanding-panel" aria-busy={!!sourcePhase} data-reading={!!sourcePhase}><div className="panel-heading"><span className="eyebrow">Make sure we understand</span><h2>What you offer</h2></div>
        {sourcePhase && <SourceProgress phase={sourcePhase} />}
        {!p.brief.facts.length ? !sourcePhase && <div className="quiet-empty"><p>A short understanding of what you offer will appear here, with quotes you can check against the source.</p><p>You decide what is true before we write.</p></div> : <fieldset className="understanding-result" key={readVersion} disabled={busy}>
          <label htmlFor="product-understanding">What you offer <span> · editable interpretation</span></label>
          <textarea id="product-understanding" className="input-field" rows={3} maxLength={2000} value={p.brief.product} onChange={e => changeBrief('product', e.target.value)} />
          <label htmlFor="reader">Who needs it, and in what situation?</label>
          <textarea id="reader" className="input-field" rows={2} maxLength={1000} value={p.brief.audience} onChange={e => changeBrief('audience', e.target.value)} />
          <details className="source-details"><summary>Evidence from your source · {p.brief.facts.length} quotes</summary>
            <p className="helper">These words appear in the source. That does not independently verify the claims.</p>
            <ul className="fact-list">{p.brief.facts.map(f => <li key={f.id}><span>{f.id}</span><blockquote>{f.quote}</blockquote><button aria-label={`Remove fact ${f.id}`} onClick={() => setProject(prev => ({ ...prev, brief: { ...prev.brief, facts: prev.brief.facts.filter(fact => fact.id !== f.id) }, confirmed: false, directions: [], selected: '', proposal: null }))}>Remove</button></li>)}</ul>
          </details>
          <label htmlFor="context-answer">{p.brief.question} <span>Optional</span></label>
          <textarea id="context-answer" className="input-field" rows={3} maxLength={2000} value={p.brief.answer} onChange={e => changeBrief('answer', e.target.value)} placeholder="A real observation, customer phrase or useful constraint." />
          <div className="brief-pair"><div><label htmlFor="voice">How should it sound?</label><input id="voice" className="input-field" maxLength={1000} value={p.brief.voice} onChange={e => changeBrief('voice', e.target.value)} placeholder="Like a thoughtful person explaining it" /></div>
            <div><label htmlFor="action">What should the reader do?</label><input id="action" className="input-field" maxLength={300} value={p.brief.action} onChange={e => changeBrief('action', e.target.value)} placeholder="Get in touch, see the work, try it…" /></div></div>
          <label className="check-label"><input type="checkbox" checked={p.confirmed} onChange={e => setProject(prev => ({ ...prev, confirmed: e.target.checked }))} />This describes the offer and reader accurately.</label>
          <button className="btn-primary" disabled={!p.confirmed || !p.brief.product.trim() || !p.brief.audience.trim() || !p.original.trim()} onClick={getDirections}>{busy ? 'Finding directions…' : p.directions.length ? 'Explore new directions' : 'Find three directions'}</button>
        </fieldset>}
      </section>
    </div> : <div className="writing-grid">
      <aside className="workspace-panel original-panel"><span className="eyebrow">Your starting point</span><h2>The original</h2>
        <div className="original-copy">{shownOriginal}</div>
        {shownUrl && <a className="text-link" href={shownUrl} target="_blank" rel="noreferrer">Open source page ↗</a>}
        <details className="source-details"><summary>The brief & evidence</summary><p>{shownBrief.product}</p><p>{shownBrief.audience}</p>{shownBrief.facts.map(f => <blockquote key={f.id}><span>{f.id}</span> {f.quote}</blockquote>)}</details>
        <button className="text-link" disabled={busy} onClick={() => setTab('source')}>Edit source and brief</button>
      </aside>
      <section className="workspace-panel working-panel" aria-busy={busy}>
        {!draftContextReady && p.draft && <p className="project-notice">Your draft keeps the brief and original used to create it. Changes to the source apply to your next draft.</p>}
        {tab === 'directions' ? <>
          <div className="panel-heading"><span className="eyebrow">Choose the thought first</span><h2>What is worth saying?</h2><p>Read the argument beneath each headline. Choose the one that feels true and useful to your reader.</p></div>
          <fieldset disabled={busy || !p.confirmed} className="direction-options"><legend className="sr-only">Message direction</legend>
            {p.directions.map((d, i) => <label className="direction-option" data-selected={p.selected === d.id} key={d.id}>
              <div className="direction-title"><input type="radio" name="direction" value={d.id} checked={p.selected === d.id} onChange={() => setProject(prev => record({ ...prev, selected: d.id, proposal: null }, 'direction-selected', `${d.title}: ${d.premise}`))} /><span>0{i + 1} · {d.title}</span></div>
              <h3>{d.headline}</h3><p>{d.premise}</p><div className="direction-evidence">Based on {d.evidence.join(', ')}<details><summary>Check the support</summary>{d.evidence.map(id => <blockquote key={id}>{p.brief.facts.find(f => f.id === id)?.quote}</blockquote>)}</details></div><p className="direction-question">To learn: {d.uncertainty}</p>
            </label>)}
          </fieldset>
          {!p.confirmed && <p className="project-notice">The brief changed. Review it and generate new directions.</p>}
          <div className="action-row"><button className="btn-primary" disabled={busy || !draftContextReady} onClick={getDraft}>{busy ? 'Writing your draft…' : p.draft ? 'Write a new draft' : 'Develop this direction'}</button>
            <button className="text-link" disabled={busy} onClick={() => { setTab('source'); setStatus('Add what feels missing to the brief before exploring again.'); setProject(prev => record(prev, 'directions-rejected', 'None of these ideas fit.')) }}>None of these feels right</button></div>
        </> : p.draft && <>
          <div className="panel-heading"><span className="eyebrow">A draft to make your own</span><h2>{p.context?.direction.title || 'Your working copy'}</h2><p>Edit directly, or ask for a change to one passage.</p></div>
          <fieldset disabled={busy} className="draft-fields">{fields.map(key => <div key={key}>
            <label htmlFor={`draft-${key}`}>{labels[key]}</label>
            <textarea id={`draft-${key}`} className={`input-field draft-${key}`} maxLength={key === 'body' ? 6000 : 1000} rows={key === 'body' ? 6 : key === 'headline' ? 3 : 2} value={p.draft![key]}
              onFocus={() => { editStart.current = { field: key, before: p.draft![key] }; setProject(prev => checkpoint(prev, `Before editing ${labels[key].toLowerCase()}`)) }}
              onChange={e => editDraft(key, e.target.value)} onBlur={() => finishEdit(key)} />
          </div>)}</fieldset>
          <details className="source-details"><summary>Editorial observations · {p.observations.length}</summary><p className="helper">Model suggestions, not independent fact checks. Edits can introduce new claims.</p>
            {p.observations.length ? <ul>{p.observations.map((o, i) => <li key={i}>{labels[o.field]}: {o.concern}</li>)}</ul> : <p>No observations retained for this version. Review every claim against your source.</p>}</details>
          <div className="revision-box"><h3>Try a change</h3><fieldset disabled={busy || !p.context}>
            <label htmlFor="revision-field">Passage</label><select id="revision-field" className="input-field" value={field} onChange={e => setField(e.target.value as Field)}>{fields.map(f => <option value={f} key={f}>{labels[f]}</option>)}</select>
            <label htmlFor="revision-note">What is not quite right?</label><textarea id="revision-note" className="input-field" rows={3} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder="Keep the idea, but make this passage more specific…" />
            <button className="secondary-button" disabled={!note.trim() || !!p.proposal || !p.draft[field]?.trim()} onClick={getRevision}>{busy ? 'Revising…' : `Revise ${labels[field].toLowerCase()}`}</button>
          </fieldset>
            {p.proposal && <div className="revision-proposal"><span className="eyebrow">Proposed {labels[p.proposal.field].toLowerCase()}</span>
              <div className="revision-comparison"><div><h4>Current when requested</h4><p>{p.proposal.before}</p></div><div><h4>Proposed</h4><p>{p.proposal.after}</p></div></div>
              <p className="helper">Your note: {p.proposal.note}</p><p className="helper">{p.proposal.reason}</p>{p.proposal.concern && <p className="helper">Review: {p.proposal.concern}</p>}
              {p.draft[p.proposal.field] !== p.proposal.before && <p className="project-notice">You edited this passage. Discard this proposal and request a fresh revision.</p>}
              <div className="action-row"><button className="btn-primary" disabled={busy || p.draft[p.proposal.field] !== p.proposal.before} onClick={() => {
                setProject(prev => { const proposal = prev.proposal!; return checkpoint(record(acceptRevision(checkpoint(prev, 'Before accepted revision')), 'revision-accepted', proposal.note, proposal.before, proposal.after), `Accepted ${labels[proposal.field].toLowerCase()} revision`) }); setStatus('Revision accepted. The other passages are unchanged.')
              }}>Accept revision</button><button className="secondary-button" disabled={busy} onClick={() => { setProject(prev => record({ ...prev, proposal: null }, 'revision-rejected', prev.proposal!.note, prev.proposal!.before, prev.proposal!.after)); setStatus('Proposal discarded. Your draft is unchanged.') }}>Keep my wording</button></div>
            </div>}
          </div>
          <details className="source-details"><summary>Writing guidance for this project</summary><label htmlFor="writing-guidance">Keep useful preferences here. You control what carries into future writing.</label>
            <textarea id="writing-guidance" className="input-field" rows={4} maxLength={2000} disabled={busy} value={p.brief.guidance} onChange={e => setProject(prev => ({ ...prev, brief: { ...prev.brief, guidance: e.target.value } }))} placeholder="Phrases to keep or avoid, examples you like, and why." /></details>
          <details className="source-details"><summary>Version history · {p.versions.length}</summary><p className="helper">Up to 100 saved versions and 300 decisions per project. Download the project to keep an archive.</p>
            <ol className="version-list">{p.versions.map(v => <li key={v.id}><span>{v.label}<small>{new Date(v.at).toLocaleTimeString()}</small></span><button disabled={busy} onClick={() => {
              setProject(prev => checkpoint(record({ ...checkpoint(prev, 'Before restoring version'), draft: { ...v.draft }, context: v.context, proposal: null, observations: [], preference: '', preferenceReason: '', ready: false }, 'version-restored', v.id), 'Restored version'))
              setStatus('Version restored. The previous draft remains in history.')
            }}>Restore</button></li>)}</ol>
          </details>
          <div className="decision-box"><span className="eyebrow">The test that matters now</span><h3>Would you use this?</h3><fieldset disabled={busy}>
            <legend className="sr-only">Which copy do you prefer?</legend><div className="preference-options">{([['draft', 'This draft'], ['original', 'The original'], ['neither', 'Neither yet']] as const).map(([value, label]) => <label key={value}><input type="radio" name="preference" checked={p.preference === value} onChange={() => setProject(prev => record({ ...prev, preference: value, ready: false }, 'preference', value, prev.context?.original || prev.original, copyText(prev.draft!)))} />{label}</label>)}</div>
            <label htmlFor="preference-reason">What makes the difference?</label><textarea id="preference-reason" className="input-field" rows={2} maxLength={2000} value={p.preferenceReason} onChange={e => setProject(prev => ({ ...prev, preferenceReason: e.target.value }))} onBlur={() => setProject(prev => record(prev, 'preference-reason', prev.preferenceReason))} placeholder="The specific thing that makes this work, or still gets in the way." />
            <label className="check-label"><input type="checkbox" checked={p.ready} onChange={e => setProject(prev => record({ ...prev, ready: e.target.checked }, 'publish-intent', e.target.checked ? 'User says ready to publish; not evidence of actual publication.' : 'Not ready.'))} />I have checked the claims and would publish this draft.</label>
          </fieldset><p className="helper">Next, show it to someone in your audience. Ask what is offered, who it is for, and what they would do next. Preference and comprehension do not establish conversion.</p>
            <div className="action-row"><button className="btn-primary" disabled={busy} onClick={() => {
              const updated = record(p, 'copy-exported', 'Text downloaded; no preference or publication inferred.'); setProject(updated); download('copylab-draft.txt', copyText(p.draft!), 'text/plain'); setStatus('Draft downloaded. Your project and original remain here.')
            }}>Download copy</button><button className="secondary-button" disabled={busy} onClick={async () => { try { await navigator.clipboard.writeText(copyText(p.draft!)); setProject(prev => record(prev, 'copy-copied', 'Copy action only.')); setStatus('Copied to clipboard.') } catch { setFailed(true); setStatus('Clipboard unavailable. Download the copy instead.') } }}>Copy text</button></div>
          </div>
        </>}
      </section>
    </div>}
  </div>
}
