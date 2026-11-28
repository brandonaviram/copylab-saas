'use server'

import { importPage } from '@/lib/page-source'
import { understandSource, findDirections, writeDraft, reviseDraft } from '@/lib/workspace-model'
import type { Brief, Direction, Draft, Field } from '@/lib/workspace'

// Error text from providers may contain request data; keep the action boundary quiet.
async function run<T>(task: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try { return { ok: true, data: await task() } } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const safe = /^(Use a public|This address|The URL|Too many website|Could not read this page|The page is too large|Website|Too little readable|Paste a little|The source references|Three complete|A direction referenced|The directions repeated|The response was incomplete|Copy generation is not configured|Add at least|Select a copy|Add some text)/.test(message)
    return { ok: false, error: safe ? message : 'That request could not be completed. Your work is preserved. Please try again.' }
  }
}
export async function importSource(url: string) { return run(() => importPage(url)) }
export async function understand(source: string) { return run(() => understandSource(source)) }
export async function directions(brief: Brief, original = '') { return run(() => findDirections(brief, original)) }
export async function draft(brief: Brief, direction: Direction, original = '') { return run(() => writeDraft(brief, direction, original)) }
export async function revise(brief: Brief, copy: Draft, field: Field, note: string, original = '') { return run(() => reviseDraft(brief, copy, field, note, original)) }
