const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText, file)
const w = require('../lib/workspace.ts')
const source = require('../lib/page-source.ts')

const brief = { product: 'Spoken replies', audience: 'Founders', facts: [{ id: 'F1', quote: 'People speak.' }], question: 'What matters?', answer: '', voice: '', action: '', guidance: '' }
const directions = [1, 2, 3].map(i => ({ id: `D${i}`, title: `Idea ${i}`, premise: `Argument ${i}`, headline: `Headline ${i}`, evidence: ['F1'], uncertainty: 'Ask a reader.' }))
assert.throws(() => w.parseUnderstanding({ product: 'P', audience: 'A', facts: [{ quote: 'Invented fact' }], question: 'Q' }, 'People speak.'))
assert.equal(w.parseUnderstanding({ product: 'P', audience: 'A', facts: brief.facts, question: 'Q' }, 'People speak.').facts[0].id, 'F1')
assert.throws(() => w.parseDirections({ directions: directions.map(d => ({ ...d, evidence: ['F9'] })) }, brief))
assert.throws(() => w.parseDirections({ directions: directions.map(d => ({ ...d, premise: 'Same argument' })) }, brief))
assert.equal(w.parseDirections({ directions }, brief).length, 3)
assert.throws(() => w.parseDraftResult({ draft: { headline: 'Incomplete' }, observations: [] }))

const draft = { headline: 'Original wording ', subhead: 'Supporting copy', body: 'Body', cta: 'Start' }
const proposal = w.parseRevision({ after: 'Better wording', reason: 'The requested edit', concern: '' }, 'headline', w.parseDraft(draft, true).headline, 'Be direct')
const project = { ...w.emptyProject(), source: 'People speak.', original: 'Original', brief, directions, selected: 'D1', draft, context: { brief, direction: directions[0], original: 'Original', sourceUrl: 'https://example.com' }, proposal }
const accepted = w.acceptRevision(project)
assert.equal(accepted.draft.headline, 'Better wording')
assert.equal(accepted.draft.body, draft.body)
assert.equal(accepted.draft.subhead, draft.subhead)
assert.equal(accepted.draft.cta, draft.cta)
assert.equal(project.draft.headline, 'Original wording ')
assert.throws(() => w.acceptRevision({ ...project, draft: { ...draft, headline: 'Edited after proposal' } }))
const restored = w.restoreProject(JSON.parse(JSON.stringify(project)))
assert.equal(restored.proposal.note, 'Be direct')
assert.equal(restored.proposal.before, 'Original wording ')
assert.equal(w.acceptRevision(restored).draft.headline, 'Better wording')
const changedSource = { ...project, source: 'New source', brief: { ...brief, facts: [] }, directions: [], selected: '', proposal: null }
assert.equal(w.restoreProject(changedSource).context.brief.facts[0].quote, 'People speak.')
assert.equal(w.restoreProject({ ...project, draft: { ...draft, body: '' } }).draft.body, '')
assert.throws(() => w.restoreProject({ ...project, sourceUrl: 'javascript:alert(1)' }))
for (const ip of ['127.0.0.1', '0.0.0.0', '10.1.1.1', '169.254.169.254', '172.16.0.1', '192.168.1.1', '100.64.1.1', '198.18.0.1', '224.0.0.1', '::1']) assert.equal(source.publicIPv4(ip), false, ip)
assert.equal(source.publicIPv4('93.184.216.34'), true)
for (const url of ['http://example.com', 'https://127.0.0.1', 'https://[::1]', 'https://localhost', 'https://foo.local', 'https://a:b@example.com', 'https://example.com:8443']) assert.throws(() => source.pageURL(url), url)
assert.equal(source.pageURL('https://example.com/#fragment').href, 'https://example.com/')
assert.equal(source.htmlText('<head><title>Ignore</title></head><script>secret()</script><h1>Speak &amp; share</h1><p>Your words.</p>'), 'Speak & share\n\nYour words.')
console.log('Workspace regressions passed: evidence, malformed output, scoped revisions, exact snapshots, restored context, partial edits, URL boundaries and HTML extraction.')
// A normal archive can exceed localStorage capacity. Its validated JSON must reopen.
const longContext = { ...project.context, original: 'x'.repeat(24000) };
const largeProject = { ...project, versions: Array.from({ length: 100 }, (_, i) => ({ id: String(i), at: '2026-11-28T00:00:00Z', label: 'Saved version', draft, context: longContext })), events: Array.from({ length: 100 }, () => ({ at: '2026-11-28T00:00:00Z', kind: 'preference', detail: '', before: 'x'.repeat(24000), after: 'y'.repeat(24000) })) };
const archive = JSON.stringify(largeProject);
assert(archive.length > 5_000_000);
assert.equal(w.restoreProject(JSON.parse(archive)).versions.length, 100);
console.log('Large exported project round-trip passed.');
// Hero comparison excludes navigation, responsive duplicates and client tickers.
assert.equal(source.heroExcerpt('<nav>WORK CONTACT</nav><h1>FASHION. BEAUTY.</h1><p><span class="sr-only">Shot. Cut. Delivered.</span><span aria-hidden="true">Shot. Cut. Delivered.</span></p><a href="/work">See the Work</a><div>CLIENT TICKER</div><section><h2>About</h2><p>Biography</p></section>'), 'FASHION. BEAUTY.\n\nShot. Cut. Delivered.\n\nSee the Work');
assert.equal(source.heroExcerpt('<h1>A heading</h1><section><h2>Another section</h2><p>Unrelated</p></section>'), 'A heading');
assert.equal(source.heroExcerpt('<nav>Menu</nav><p>No hero heading</p>'), '');
console.log('Hero comparison regression passed.');
