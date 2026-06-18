'use client'

import { useState } from 'react'
import type { CopyResult as CopyResultType } from '@/lib/copylab'

export function CopyResult({ result, variantNumber }: { result: CopyResultType; variantNumber?: number }) {
  const [copied, setCopied] = useState<string | null>(null)

  async function copyToClipboard(text: string, label: string) {
    await navigator.clipboard.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(null), 2000)
  }

  const variantId = variantNumber ? `-v${variantNumber}` : ''

  return (
    <div className="space-y-8">{!variantNumber && (
        <div className="text-center mb-12">
          <h2 className="text-4xl font-light text-light-90 mb-2">Your Copy</h2>
          <p className="text-gray-80 font-light">Generated using proven conversion principles</p>
        </div>
      )}

      {/* Headline */}
      <div className="card border-l-2 border-light">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60">
            Primary Headline
          </h3>
          <button
            onClick={() => copyToClipboard(result.headline, `headline${variantId}`)}
            className="text-xs text-light hover:text-light-90 font-light transition-colors"
          >
            {copied === `headline${variantId}` ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-3xl font-light text-light leading-tight">
          {result.headline}
        </p>
      </div>

      {/* Subhead */}
      <div className="card border-l-2 border-light-60">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60">
            Subheadline
          </h3>
          <button
            onClick={() => copyToClipboard(result.subhead, `subhead${variantId}`)}
            className="text-xs text-light hover:text-light-90 font-light transition-colors"
          >
            {copied === `subhead${variantId}` ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-xl font-light text-gray-80 leading-relaxed">
          {result.subhead}
        </p>
      </div>

      {/* Body */}
      <div className="card border-l-2 border-light-60">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60">
            Body Copy
          </h3>
          <button
            onClick={() => copyToClipboard(result.body, `body${variantId}`)}
            className="text-xs text-light hover:text-light-90 font-light transition-colors"
          >
            {copied === `body${variantId}` ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-base font-light text-gray-80 leading-relaxed">
          {result.body}
        </p>
      </div>

      {/* CTA */}
      <div className="card border-l-2 border-light">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60">
            Call to Action
          </h3>
          <button
            onClick={() => copyToClipboard(result.cta, `cta${variantId}`)}
            className="text-xs text-light hover:text-light-90 font-light transition-colors"
          >
            {copied === `cta${variantId}` ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <button className="btn-primary">
          {result.cta}
        </button>
      </div>

      {/* Alt Headline */}
      <div className="card border-l-2 border-light-60">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60">
            Alternative Headline (A/B Test)
          </h3>
          <button
            onClick={() => copyToClipboard(result.alt_headline, `alt${variantId}`)}
            className="text-xs text-light hover:text-light-90 font-light transition-colors"
          >
            {copied === `alt${variantId}` ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-3xl font-light text-light leading-tight">
          {result.alt_headline}
        </p>
      </div>

      {/* Principles Used */}
      <div className="card bg-light-5">
        <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60 mb-4">
          Conversion Principles Applied
        </h3>
        <div className="flex flex-wrap gap-2">
          <span className="badge">
            Law: {result.principles_used.law}
          </span>
          <span className="badge">
            Play: {result.principles_used.play}
          </span>
          <span className="badge">
            Voice: {result.principles_used.voice}
          </span>
        </div>
      </div>

      {/* Ogilvy Score */}
      {result.ogilvy_score && (
        <div className="card border-l-2 border-light">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h3 className="text-xs font-normal tracking-[1.5px] uppercase text-light-60 mb-1">
                Ogilvy Score
              </h3>
              <p className="text-xs text-gray-80 font-light">
                Based on David Ogilvy&apos;s advertising principles
              </p>
            </div>
            <div className="text-right">
              <span className={`text-4xl font-light ${
                result.ogilvy_score.overall >= 70 ? 'text-green-400' :
                result.ogilvy_score.overall >= 50 ? 'text-yellow-400' :
                'text-red-400'
              }`}>
                {result.ogilvy_score.overall}
              </span>
              <span className="text-light-60 text-lg">/100</span>
            </div>
          </div>

          {/* Score Breakdown */}
          <div className="space-y-3 mb-6">
            {Object.entries(result.ogilvy_score.checks).map(([key, { score, reason }]) => (
              <div key={key} className="flex items-center gap-3">
                <div className="w-32 text-xs text-light-60 capitalize">
                  {key.replace(/_/g, ' ')}
                </div>
                <div className="flex-1 h-2 bg-dark rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      score >= 70 ? 'bg-green-400' :
                      score >= 50 ? 'bg-yellow-400' :
                      'bg-red-400'
                    }`}
                    style={{ width: `${score}%` }}
                  />
                </div>
                <div className="w-8 text-xs text-light-60 text-right">{score}</div>
              </div>
            ))}
          </div>

          {/* Strengths & Improvements */}
          <div className="grid md:grid-cols-2 gap-4">
            {result.ogilvy_score.strengths.length > 0 && (
              <div>
                <h4 className="text-xs font-normal tracking-[1px] uppercase text-green-400 mb-2">
                  Strengths
                </h4>
                <ul className="space-y-1">
                  {result.ogilvy_score.strengths.map((s, i) => (
                    <li key={i} className="text-xs text-gray-80 font-light">✓ {s}</li>
                  ))}
                </ul>
              </div>
            )}
            {result.ogilvy_score.improvements.length > 0 && (
              <div>
                <h4 className="text-xs font-normal tracking-[1px] uppercase text-yellow-400 mb-2">
                  Could Improve
                </h4>
                <ul className="space-y-1">
                  {result.ogilvy_score.improvements.map((s, i) => (
                    <li key={i} className="text-xs text-gray-80 font-light">→ {s}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Copy All Button */}
      <div className="flex justify-center pt-8">
        <button
          onClick={() => {
            const allCopy = `HEADLINE:\n${result.headline}\n\nSUBHEAD:\n${result.subhead}\n\nBODY:\n${result.body}\n\nCTA:\n${result.cta}\n\nALT HEADLINE:\n${result.alt_headline}`
            copyToClipboard(allCopy, `all${variantId}`)
          }}
          className="btn-primary px-12"
        >
          {copied === `all${variantId}` ? '✓ Copied All' : 'Copy All to Clipboard'}
        </button>
      </div>
    </div>
  )
}
