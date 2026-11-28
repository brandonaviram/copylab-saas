// Shared, JSON-serializable project contract. No provider code in the browser.
export const fields = ['headline', 'subhead', 'body', 'cta'] as const
export type Field = typeof fields[number]
export type Draft = Record<Field, string>
export type Fact = { id: string; quote: string }
export type Understanding = { product: string; audience: string; facts: Fact[]; question: string }
export type Brief = Understanding & { answer: string; voice: string; action: string; guidance: string }
export type Direction = { id: string; title: string; premise: string; headline: string; evidence: string[]; uncertainty: string }
export type Observation = { field: Field; concern: string }
export type DraftResult = { draft: Draft; observations: Observation[] }
export type Revision = { field: Field; before: string; after: string; reason: string; concern: string; note: string }
export type Event = { at: string; kind: string; detail: string; before?: string; after?: string }
export type DraftContext = { brief: Brief; direction: Direction; original: string; sourceUrl: string }
export type Version = { id: string; at: string; label: string; draft: Draft; context: DraftContext | null }
export type Project = {
  schema: 1; source: string; sourceUrl: string; original: string; brief: Brief;
  confirmed: boolean; directions: Direction[]; selected: string; draft: Draft | null;
  context: DraftContext | null;
  observations: Observation[]; proposal: Revision | null; versions: Version[]; events: Event[];
  preference: '' | 'draft' | 'original' | 'neither'; preferenceReason: string; ready: boolean;
}
export const emptyProject = (): Project => ({
  schema: 1, source: '', sourceUrl: '', original: '',
  brief: { product: '', audience: '', facts: [], question: '', answer: '', voice: '', action: '', guidance: '' },
  confirmed: false, directions: [], selected: '', draft: null, context: null, observations: [], proposal: null,
  versions: [], events: [], preference: '', preferenceReason: '', ready: false,
})

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object.')
  return value as Record<string, unknown>
}
export function text(value: unknown, max = 8000, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) throw new Error('A required text field is missing or too long.')
  return value.trim()
}
function list(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Error('Invalid response list.')
  return value
}
export function parseJSON(raw: string): unknown {
  return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))
}
export function parseUnderstanding(value: unknown, source: string): Understanding {
  const v = object(value)
  const quotes = list(v.facts, 10).map(item => text(object(item).quote, 1800))
  if (!quotes.length || quotes.some(quote => !source.includes(quote))) throw new Error('The source references could not be verified. Please retry or paste a clearer excerpt.')
  return { product: text(v.product, 2000), audience: text(v.audience, 1000),
    facts: [...new Set(quotes)].map((quote, i) => ({ id: `F${i + 1}`, quote })), question: text(v.question, 500) }
}
export function parseBrief(value: unknown): Brief {
  const v = object(value)
  const facts = list(v.facts, 10).map(item => { const f = object(item); return { id: text(f.id, 30), quote: text(f.quote, 1800) } })
  if (!facts.length || new Set(facts.map(f => f.id)).size !== facts.length) throw new Error('Add at least one distinct source fact.')
  return { product: text(v.product, 2000), audience: text(v.audience, 1000), facts,
    question: text(v.question, 500, true), answer: text(v.answer, 2000, true), voice: text(v.voice, 1000, true),
    action: text(v.action, 300, true), guidance: text(v.guidance, 2000, true) }
}
export function parseDirections(value: unknown, brief: Brief): Direction[] {
  const candidates = list(object(value).directions, 3)
  if (candidates.length !== 3) throw new Error('Three complete directions were not returned. Your previous work is preserved.')
  const result = candidates.map((item, i) => parseDirection({ ...object(item), id: `D${i + 1}` }, brief))
  if (new Set(result.map(d => d.premise.toLowerCase())).size !== 3) throw new Error('The directions repeated the same premise. Please try again.')
  return result
}
export function parseDirection(value: unknown, brief: Brief): Direction {
  const d = object(value)
  const evidence = list(d.evidence, 10).map(e => text(e, 30))
  if (!evidence.length || evidence.some(id => !brief.facts.some(f => f.id === id))) throw new Error('A direction referenced missing evidence.')
  return { id: text(d.id, 30), title: text(d.title, 100), premise: text(d.premise, 700),
    headline: text(d.headline, 300), evidence, uncertainty: text(d.uncertainty, 500) }
}
export function parseDraft(value: unknown, allowEmpty = false): Draft {
  const v = object(value)
  return Object.fromEntries(fields.map(field => {
    const checked = text(v[field], field === 'body' ? 6000 : 1000, allowEmpty)
    return [field, allowEmpty ? v[field] as string : checked]
  })) as Draft
}
export function parseDraftResult(value: unknown): DraftResult {
  const v = object(value)
  return { draft: parseDraft(v.draft), observations: list(v.observations, 8).map(item => {
    const o = object(item)
    if (!fields.includes(o.field as Field)) throw new Error('Unknown copy field.')
    return { field: o.field as Field, concern: text(o.concern, 600) }
  }) }
}
export function parseRevision(value: unknown, field: Field, before: string, note = ''): Revision {
  const v = object(value)
  return { field, before, after: text(v.after, field === 'body' ? 6000 : 1000), reason: text(v.reason, 600), concern: text(v.concern, 600, true), note }
}
export function acceptRevision(project: Project): Project {
  const p = project.proposal
  if (!p || !project.draft || project.draft[p.field] !== p.before) throw new Error('The text changed since this proposal. Request a fresh revision.')
  return { ...project, draft: { ...project.draft, [p.field]: p.after }, proposal: null, preference: '', preferenceReason: '', ready: false,
    observations: project.observations.filter(o => o.field !== p.field).concat(p.concern ? [{ field: p.field, concern: p.concern }] : []).slice(-8) }
}
export function copyText(draft: Draft): string { return fields.map(field => draft[field]).join('\n\n') }
function parseContext(value: unknown): DraftContext | null {
  if (!value) return null
  const c = object(value); const brief = parseBrief(c.brief)
  const sourceUrl = text(c.sourceUrl, 2048, true)
  if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) throw new Error('Invalid source link.')
  return { brief, direction: parseDirection(c.direction, brief), original: text(c.original, 24000, true), sourceUrl }
}
export function restoreProject(value: unknown): Project {
  const v = object(value)
  if (v.schema !== 1) throw new Error('Unknown project version.')
  const p = emptyProject()
  for (const key of ['source', 'sourceUrl', 'original'] as const) p[key] = text(v[key], key === 'sourceUrl' ? 2048 : 24000, true)
  if (p.sourceUrl && !/^https:\/\//i.test(p.sourceUrl)) throw new Error('Invalid source link.')
  const b = object(v.brief)
  p.brief = { product: text(b.product, 2000, true), audience: text(b.audience, 1000, true),
    facts: list(b.facts, 10).map(f => ({ id: text(object(f).id, 30), quote: text(object(f).quote, 1800) })),
    question: text(b.question, 500, true), answer: text(b.answer, 2000, true), voice: text(b.voice, 1000, true),
    action: text(b.action, 300, true), guidance: text(b.guidance, 2000, true) }
  p.directions = list(v.directions, 3).map(d => parseDirection(d, p.brief))
  p.selected = text(v.selected, 30, true)
  if (p.selected && !p.directions.some(d => d.id === p.selected)) throw new Error('Selected direction missing.')
  p.confirmed = v.confirmed === true; p.draft = v.draft ? parseDraft(v.draft, true) : null
  p.context = parseContext(v.context)
  p.observations = list(v.observations, 8).map(item => { const o = object(item); if (!fields.includes(o.field as Field)) throw new Error('Unknown field.'); return { field: o.field as Field, concern: text(o.concern, 600) } })
  p.versions = list(v.versions, 100).map(item => { const h = object(item); return { id: text(h.id, 100), at: text(h.at, 100), label: text(h.label, 200), draft: parseDraft(h.draft, true), context: parseContext(h.context) } })
  p.events = list(v.events, 300).map(item => { const e = object(item); return { at: text(e.at, 100), kind: text(e.kind, 100), detail: text(e.detail, 8000, true),
    ...(typeof e.before === 'string' ? { before: text(e.before, 24000, true) } : {}), ...(typeof e.after === 'string' ? { after: text(e.after, 24000, true) } : {}) } })
  p.preference = ['draft', 'original', 'neither'].includes(String(v.preference)) ? v.preference as Project['preference'] : ''
  p.preferenceReason = text(v.preferenceReason, 2000, true); p.ready = v.ready === true
  if (v.proposal && p.draft) {
    const r = object(v.proposal)
    if (!fields.includes(r.field as Field)) throw new Error('Invalid proposal field.')
    text(r.before, 6000, true)
    p.proposal = parseRevision(r, r.field as Field, r.before as string, text(r.note ?? '', 2000, true))
  }
  return p
}
