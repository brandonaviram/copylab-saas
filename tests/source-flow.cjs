// Component event regression. Browser rendering is verified separately in /verify-workspace.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ts = require('typescript')
const React = require('react')
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, file)
const workspace = require('../lib/workspace.ts')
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
  vm.runInNewContext(code, { exports: module.exports, module, require: id => id === 'react' ? hooks : id === '@/app/workspace-actions' ? actions : id === '@/lib/workspace' ? workspace : require(id), setTimeout, clearTimeout })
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
  imported.resolve({ ok: true, data: { source, url: 'https://voicealign.xyz/' } }); await tick()
  assert.deepEqual(calls[1], ['read', source], 'one submit must read the newly imported text')
  assert.equal(calls[0][1], 'https://voicealign.xyz')
  assert.equal(h.project().source, source)
  read.resolve({ ok: true, data: understanding }); await tick()
  assert.equal(h.project().brief.product, understanding.product)
  assert.equal(h.project().confirmed, false)
  assert.equal(h.project().original, source)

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
  console.log('Source flow passed: one submit, fresh text, domain normalization, duplicate guard, reading-only retry and import failure.')
})().catch(error => { console.error(error); process.exitCode = 1 })
