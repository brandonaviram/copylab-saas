'use client'
import { useState, useRef } from 'react'
import { generateCopy } from '@/app/actions'
import { CopyResult } from '@/components/CopyResult'
import type { CopyResult as Result } from '@/lib/copylab'

const examples = [
  { name: 'Notebook', product: 'A notebook app with text search and folders. No measured time savings or customer counts available.', audience: 'Freelancers finding notes between meetings' },
  { name: 'Email service', product: 'A service that drafts and schedules follow-up emails. No performance statistics or refund guarantee available.', audience: 'Independent consultants following up with prospects' },
]
export function GeneratorForm({ generate = generateCopy }: { generate?: typeof generateCopy } = {}) {
  const [results, setResults] = useState<Result[]>([])
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('Your variants will appear here.')
  const [failed, setFailed] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const pending = useRef(false)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending.current) return
    const data = new FormData(e.currentTarget)
    pending.current = true
    setLoading(true); setFailed(false)
    setStatus(results.length ? 'Generating… Previous copy remains below.' : 'Generating three variants…')
    try {
      const response = await generate(data)
      if (!response.success || !response.data) throw new Error(response.error || 'Generation failed. Please try again.')
      setResults(response.data)
      setStatus(response.message || `${response.data.length} of 3 variants ready.`)
    } catch (error) {
      setFailed(true)
      setStatus((error instanceof Error ? error.message : 'Generation failed. Please try again.') + (results.length ? ' Previous copy is still available.' : ''))
    } finally { pending.current = false; setLoading(false) }
  }
  return <div className="workspace-grid">
    <form ref={form} onSubmit={submit} className="brief-panel card">
      <h2>Your brief</h2>
      <fieldset disabled={loading} className="brief-fields">
        <label htmlFor="product">Product or service</label>
        <textarea id="product" name="product" required className="input-field" rows={4} placeholder="What it does, and the facts you can support" />
        <label htmlFor="audience">Audience</label>
        <textarea id="audience" name="audience" required className="input-field" rows={2} placeholder="Who needs it, and what they are trying to do" />
        <label htmlFor="stage">Funnel stage</label>
        <select id="stage" name="stage" className="input-field" defaultValue="awareness">
          <option value="awareness">Awareness</option><option value="consideration">Consideration</option><option value="decision">Decision</option><option value="retention">Retention</option>
        </select>
        <label htmlFor="brand_voice">Voice <span>(optional)</span></label>
        <input id="brand_voice" name="brand_voice" className="input-field" placeholder="Direct, warm, conversational" />
        <label htmlFor="objective">Desired action <span>(optional)</span></label>
        <input id="objective" name="objective" className="input-field" placeholder="Try the product" />
      </fieldset>
      <button type="submit" aria-disabled={loading} className="btn-primary generate-button">{loading ? 'Generating…' : results.length ? 'Generate again' : 'Generate copy'}</button>
      <details className="examples"><summary>Start with an example</summary><div>{examples.map(example => <button type="button" disabled={loading} key={example.name} onClick={() => {
        const elements = form.current!.elements
        ;(elements.namedItem('product') as HTMLTextAreaElement).value = example.product
        ;(elements.namedItem('audience') as HTMLTextAreaElement).value = example.audience
      }}>{example.name}</button>)}</div></details>
    </form>
    <section className="results-panel" aria-labelledby="results-heading">
      <h2 id="results-heading">Your copy</h2>
      <div className="generation-status" role="status" aria-live="polite" aria-atomic="true" data-error={failed}>{status}</div>
      <div className="results-content" aria-busy={loading}>
        {results.length === 0 ? <div className="empty-results"><span>Room for a new direction.</span><p>Describe your product and audience. Your copy will stay here as you work.</p></div> : results.map((result, index) => <article className="variant" key={index}><h3>Variant {index + 1}</h3><CopyResult result={result} variantNumber={index + 1} /></article>)}
      </div>
    </section>
  </div>
}
