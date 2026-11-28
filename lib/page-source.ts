import { resolve4 } from 'node:dns/promises'
import { isIP } from 'node:net'
import { request } from 'node:https'

export function publicIPv4(ip: string): boolean {
  if (isIP(ip) !== 4) return false
  const [a, b, c] = ip.split('.').map(Number)
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) || (a === 203 && b === 0 && c === 113))
}
export function pageURL(raw: string): URL {
  if (raw.length > 2048) throw new Error('The URL is too long.')
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') ||
    isIP(url.hostname.replace(/^\[|\]$/g, '')) || !url.hostname.includes('.') ||
    /\.(localhost|local|internal|test|invalid)$/i.test(url.hostname)) throw new Error('Use a public HTTPS website, or paste its copy below.')
  url.hash = ''
  return url
}

// Resolve and pin each hop. DNS rebinding and private redirect destinations are rejected.
async function readHTML(url: URL, redirects = 0): Promise<{ html: string; url: string }> {
  const addresses = await Promise.race([
    resolve4(url.hostname), new Promise<never>((_, reject) => { const timer = setTimeout(() => reject(new Error('Website lookup timed out.')), 5000); timer.unref() }),
  ])
  if (!addresses.length || addresses.some(ip => !publicIPv4(ip))) throw new Error('This address cannot be imported. Paste the page copy instead.')
  return new Promise((resolve, reject) => {
    const req = request(url, {
      method: 'GET', agent: false, family: 4, headers: { 'User-Agent': 'Copylab/1.0 (landing-page import)', Accept: 'text/html', 'Accept-Encoding': 'identity' },
      lookup: (_host, _options, callback) => callback(null, addresses[0], 4),
    }, response => {
      const status = response.statusCode || 0
      if ([301, 302, 303, 307, 308].includes(status)) {
        response.resume()
        if (redirects >= 3 || !response.headers.location) { reject(new Error('Too many website redirects. Paste the copy instead.')); return }
        try { resolve(readHTML(pageURL(new URL(response.headers.location, url).href), redirects + 1)) } catch (error) { reject(error) }
        return
      }
      if (status < 200 || status >= 300 || !response.headers['content-type']?.includes('text/html')) {
        response.resume(); reject(new Error('Could not read this page. It may require a login or block imports. Paste the copy instead.')); return
      }
      const chunks: Buffer[] = []; let size = 0
      response.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > 2_000_000) { req.destroy(new Error('The page is too large. Paste its main copy instead.')); return }
        chunks.push(chunk)
      })
      response.on('end', () => resolve({ html: Buffer.concat(chunks).toString('utf8'), url: url.href }))
      response.on('error', reject)
    })
    const deadline = setTimeout(() => req.destroy(new Error('Website import timed out. Paste its copy instead.')), 12000)
    req.on('close', () => clearTimeout(deadline)); req.on('error', reject); req.end()
  })
}
export function htmlText(html: string): string {
  const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–' }
  return html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(?:p|div|section|article|h[1-6]|li|br|button|a)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, entity: string) => {
      if (entity.startsWith('#')) {
        const n = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1))
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' '
      }
      return entities[entity.toLowerCase()] ?? all
    }).replace(/[\t \r]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 24000)
}
// A suggested comparison passage, not a replacement for the full evidence source.
export function heroExcerpt(html: string): string {
  const heading = /<h1\b[^>]*>[\s\S]*?<\/h1\s*>/i.exec(html)
  if (!heading) return ''
  const following = html.slice(heading.index + heading[0].length, heading.index + heading[0].length + 6000)
    .split(/<\/?(?:section|article|h[1-6])\b/i)[0]
  const paragraph = /<p\b[^>]*>[\s\S]*?<\/p\s*>/i.exec(following)?.[0] || ''
  const link = /<a\b[^>]*>[\s\S]*?<\/a\s*>/i.exec(following)?.[0] || ''
  return [heading[0], paragraph, link].map(part => htmlText(part
    .replace(/<span\b[^>]*\baria-hidden=["']true["'][^>]*>[\s\S]*?<\/span\s*>/gi, '')))
    .filter(Boolean).join('\n\n').slice(0, 1200)
}
export async function importPage(raw: string) {
  const page = await readHTML(pageURL(raw))
  const source = htmlText(page.html)
  if (source.length < 80) throw new Error('Too little readable copy was found. Paste the page text instead.')
  return { source, url: page.url, original: heroExcerpt(page.html) }
}
