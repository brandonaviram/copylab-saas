// Component event regression. Browser rendering is verified separately in /verify-workspace.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const React = require('react')
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, file)
const workspace = require('../lib/workspace.ts')
const original = 'A clear reply. Your words, reviewed before sending.'
const source = 'People speak their thoughts. The original transcript stays attached and the speaker reviews their reply before sending.'
const understanding = { product: 'Spoken replies', audience: 'Founders', facts: [{ id: 'F1', quote: 'People speak their thoughts.' }], question: 'What matters?' }
const tick = () => new Promise(resolve => setImmediate(resolve))
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r }); return { promise, resolve } }
function harness(actions) {
  let cursor = 0; const slots = []
  const hooks = {
    ...React,
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value }] },
    useRef(initial) { const i = cursor++; return slots[i] ||= { current: initial } },
    useEffect() {},
  }
  const module = { exports: {} }
  const file = process.env.SOURCE_COMPONENT || require.resolve('../components/DirectionWorkspace.tsx')
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  vm.runInNewContext(code, { exports: module.exports, module, require: id => id === 'react' ? hooks : id === '@/app/workspace-actions' ? actions : id === '@/lib/workspace' ? workspace : require(id), setTimeout, clearTimeout, crypto: require('node:crypto').webcrypto })
  const render = () => { cursor = 0; return module.exports.DirectionWorkspace({ actions }) }
  function find(test, element = render()) {
    if (!element || typeof element !== 'object') return
    if (test(element)) return element
    for (const child of React.Children.toArray(element.props?.children)) { const found = find(test, child); if (found) return found }
  }
  return { find, project: () => slots[0] }
}
;(async () => {
  const imported = deferred(); const read = deferred(); const calls = []
  const h = harness({ importSource: url => { calls.push(['import', url]); return imported.promise }, understand: text => { calls.push(['read', text]); return read.promise } })
  h.find(e => e.props.id === 'page-url').props.onChange({ target: { value: 'voicealign.xyz' } })
  const submit = h.find(e => e.type === 'form').props.onSubmit
  submit({ preventDefault() {} }); submit({ preventDefault() {} })
  assert.equal(calls.length, 1, 'duplicate submission must not import twice')
  imported.resolve({ ok: true, data: { source, original, url: 'https://voicealign.xyz/' } }); await tick()
  assert.deepEqual(calls[1], ['read', source], 'one submit must read the newly imported text')
  assert.equal(calls[0][1], 'https://voicealign.xyz')
  assert.equal(h.project().source, source)
  read.resolve({ ok: true, data: understanding }); await tick()
  assert.equal(h.project().brief.product, understanding.product)
  assert.equal(h.project().confirmed, false)
  assert.equal(h.project().original, original)
  h.project().original = 'A passage chosen by the writer'
  h.find(e => e.type === 'form').props.onSubmit({ preventDefault() {} }); await tick()
  assert.equal(h.project().original, 'A passage chosen by the writer', 'same-page reimport must preserve a selected passage')
  h.project().sourceUrl = 'https://another-site.com/'
  h.find(e => e.type === 'form').props.onSubmit({ preventDefault() {} }); await tick()
  assert.equal(h.project().original, original, 'a different page must not keep a stale comparison')

  let imports = 0; let reads = 0
  const failure = harness({ importSource: async () => { imports++; return { ok: true, data: { source, url: 'https://voicealign.xyz/' } } }, understand: async text => { assert.equal(text, source); return ++reads === 1 ? { ok: false, error: 'Reading failed' } : { ok: true, data: understanding } } })
  failure.find(e => e.props.id === 'page-url').props.onChange({ target: { value: 'https://voicealign.xyz/' } })
  failure.find(e => e.type === 'form').props.onSubmit({ preventDefault() {} }); await tick()
  assert.equal(failure.project().source, source)
  const retry = failure.find(e => e.type === 'button' && e.props.children === 'Try reading again')
  assert(retry, 'reading failure must offer a retry')
  await retry.props.onClick()
  assert.equal(imports, 1, 'retry must reuse text instead of fetching again')
  assert.equal(reads, 2)
  assert.equal(failure.project().brief.product, understanding.product)

  let badReads = 0
  const badImport = harness({ importSource: async () => ({ ok: false, error: 'Could not read this page' }), understand: async () => { badReads++; return { ok: true, data: understanding } } })
  badImport.find(e => e.type === 'form').props.onSubmit({ preventDefault() {} }); await tick()
  assert.equal(badReads, 0)
  assert.equal(badImport.project().source, '')
  const draftCalls = []; const revisionCalls = []
  const writing = harness({ draft: async (...args) => { draftCalls.push(args); return { ok: true, data: { draft: { headline: 'Speak.', subhead: 'Your words.', body: 'People speak.', cta: 'Try it' }, observations: [] } } }, revise: async (...args) => { revisionCalls.push(args); return { ok: true, data: { field: 'headline', before: 'Speak.', after: 'Say it.', reason: 'Shorter', concern: '', note: '' } } } })
  const direction = { id: 'D1', title: 'Reply', premise: 'A spoken reply', headline: 'Speak.', evidence: ['F1'], uncertainty: 'Reader fit' }
  writing.find(() => false)
  Object.assign(writing.project(), { source, original, confirmed: true, selected: 'D1', directions: [direction], brief: { ...workspace.emptyProject().brief, ...understanding } })
  writing.find(e => e.type === 'button' && e.props.children?.[1] === 'Choose an idea').props.onClick()
  await writing.find(e => e.type === 'button' && e.props.children === 'Develop this direction').props.onClick()
  assert.equal(draftCalls[0][2], original, 'drafting must receive the chosen original')
  writing.project().original = 'A different website'
  writing.find(e => e.props.id === 'revision-note').props.onChange({ target: { value: 'Keep the original cadence.' } })
  await writing.find(e => e.type === 'button' && e.props.children === 'Revise headline').props.onClick()
  assert.equal(revisionCalls[0][4], original, 'revision must use the original frozen with the draft')
  console.log('Source flow passed: one submit, fresh text, domain normalization, duplicate guard, reading-only retry, import failure and draft voice context.')
})().catch(error => { console.error(error); process.exitCode = 1 })
