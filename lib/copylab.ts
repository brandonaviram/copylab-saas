/**
 * Copy Lab Core Logic - Ported from CLI
 * Principle-based copywriting system
 * Supports: OPENAI_API_KEY or ANTHROPIC_API_KEY (checked in that order)
 */

import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { openai } from '@ai-sdk/openai'
import { evaluateWithOgilvy, OGILVY_SYSTEM_PROMPT_ADDITION, type OgilvyScore } from './ogilvy'

export enum FunnelStage {
  AWARENESS = 'awareness',
  CONSIDERATION = 'consideration',
  DECISION = 'decision',
  RETENTION = 'retention',
}

export interface CopyResult {
  headline: string
  subhead: string
  body: string
  cta: string
  alt_headline: string
  principles_used: {
    law: string
    play: string
    voice: string
  }
  explanation?: string
  ogilvy_score?: OgilvyScore
}

export interface GenerateParams {
  product: string
  audience: string
  funnel_stage: FunnelStage
  brand_voice?: string
  objective?: string
}

/**
 * Prefer the selected copy model, with Anthropic available when no OpenAI key is configured.
 */
function getModel() {
  if (process.env.OPENAI_API_KEY) {
    return openai('gpt-6.2-sol')
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return anthropic('claude-sonnet-5-6')
  }
  throw new Error(
    'No API key configured. Set ANTHROPIC_API_KEY or OPENAI_API_KEY in .env.local'
  )
}

// Claude Sonnet 5.6 rejects temperature, and its thinking counts toward the output limit.
function generationSettings(modelId: string, temperature: number) {
  if (modelId.startsWith('claude-')) return { maxOutputTokens: 16000 }
  return modelId === 'gpt-6.2-sol'
    ? { maxOutputTokens: 6000, providerOptions: { openai: { reasoningEffort: 'medium', forceReasoning: true } } }
    : { maxOutputTokens: 1500, temperature }
}

function recordGeneration({ response, usage, finishReason }: {
  response: { modelId: string }
  usage: unknown
  finishReason: string
}) {
  if (process.env.NODE_ENV === 'development') {
    console.info('Copylab generation receipt:', JSON.stringify({ model: response.modelId, usage, finishReason }))
  }
}

const CLAUDE_SYSTEM_PROMPT = `You are Copy Lab AI, a specialized copywriting system trained on direct response, DTC, and conversion principles.

Your knowledge base includes:
- 10 Laws (timeless persuasion mechanics)
- 10 Plays (repeatable creative angles)
- 10 Voice Moves (tonal techniques)
- 30 Atomic Templates (proven structures)

You generate copy that:
1. Uses specific numbers and timeframes (never rounded)
2. Includes lived details only real users would know
3. Focuses on identity transformation, not features
4. Creates urgency through genuine scarcity or consequence
5. Addresses objections before they form

You NEVER:
- Use corporate jargon or empty superlatives
- Make vague promises without specifics
- Focus on features without identity outcomes
- Generate generic "professional" copy
- Use fake urgency or false scarcity

When generating copy, you follow this process:
1. Analyze context to select appropriate principles
2. Stack 2-3 principles for compound effect
3. Apply voice appropriate to brand and audience
4. Include specific moments, numbers, and outcomes
5. Quality-check against conversion criteria
${OGILVY_SYSTEM_PROMPT_ADDITION}`

const PRINCIPLE_DEFINITIONS = {
  laws: {
    specificity: `
Replace vague benefits with exact moments and numbers.
- Use non-rounded numbers (7 seconds, 23 hours, 91 days - never round to 10, 20, 90)
- Include exact timeframes (Day 3, Week 2, Month 4, 2:14 pm, 9:37 am)
- Describe observable transformation moments
Example: "Day 3: redness fades. Day 7: texture smooths. Day 14: your mother asks what changed."
`,
    identity_projection: `
Sell who they become, not what they get.
- Focus on how others perceive them
- Use identity markers, not features
- Include social validation moments
Example: "Dress like someone whose opinion ends the meeting."
`,
    risk_reversal: `
Remove purchase fear by absorbing the risk.
- Make guarantee process stupid simple
- Extend beyond normal return windows
- Tell them what they keep even if they return
Example: "Use the whole bottle. Still hate it? Text 'refund' to this number."
`,
  },
  plays: {
    enemy_naming: `
Position against a specific villain or broken system.
- Name specific bad practices/ingredients
- Make enemy feel outdated or predatory
- Position buyers as smarter
Example: "Made for people done pretending polyester is a personality."
`,
    transformation_timeline: `
Map exact progression from current to desired state.
- Break into observable checkpoints
- Use before/after moments
- Include social proof moments
Example: "Week 1: Retire the hoodie. Week 3: Someone asks if you hired a stylist."
`,
    future_precedent: `
Show them who they'll be by showing who already did it.
- Use aspirational but attainable examples
- Include unexpected validators
- Make future feel inevitable
Example: "People who started 6 months ago now run it without thinking."
`,
  },
  voice: {
    quiet_part_out_loud: `
Say what everyone thinks but won't admit.
- Voice the unpostable thought
- Make taboo thoughts feel universal
- Stay honest without being cruel
Example: "For when you want to look good but not 'steal your husband' good."
`,
    admission_opener: `
Lead with uncomfortable truth about your category.
- Acknowledge the dirty secret
- Pivot immediately to your difference
- No defensive tone
Example: "Most 'sustainable' brands moved their sweatshops to countries with better PR. We manufacture 12 miles away."
`,
    preemptive_objection: `
Address the doubt before they voice it.
- Name the exact skepticism
- Validate it as reasonable
- Pivot with proof
Example: "Yes, another productivity app. Here's why this one works: it doesn't."
`,
  },
}

function selectPrinciples(funnel_stage: FunnelStage) {
  const principleMap = {
    [FunnelStage.AWARENESS]: {
      law: 'specificity',
      play: 'enemy_naming',
      voice: 'quiet_part_out_loud',
    },
    [FunnelStage.CONSIDERATION]: {
      law: 'identity_projection',
      play: 'transformation_timeline',
      voice: 'admission_opener',
    },
    [FunnelStage.DECISION]: {
      law: 'risk_reversal',
      play: 'enemy_naming',
      voice: 'preemptive_objection',
    },
    [FunnelStage.RETENTION]: {
      law: 'identity_projection',
      play: 'future_precedent',
      voice: 'admission_opener',
    },
  }
  return principleMap[funnel_stage]
}

function getPrincipleDefinition(category: keyof typeof PRINCIPLE_DEFINITIONS, name: string): string {
  const definitions = PRINCIPLE_DEFINITIONS[category] as Record<string, string>
  return definitions[name] || ''
}

function buildPrompt(params: GenerateParams): string {
  const principles = selectPrinciples(params.funnel_stage)
  const brandVoice = params.brand_voice || 'direct, helpful, conversational'
  const objective = params.objective || 'Get them interested'

  return `Generate high-converting copy for this context:

PRODUCT: ${params.product}
AUDIENCE: ${params.audience}
FUNNEL STAGE: ${params.funnel_stage}
BRAND VOICE: ${brandVoice}
OBJECTIVE: ${objective}

APPLY THESE SPECIFIC PRINCIPLES:

1. LAW - ${principles.law.toUpperCase()}
${getPrincipleDefinition('laws', principles.law)}

2. PLAY - ${principles.play.toUpperCase()}
${getPrincipleDefinition('plays', principles.play)}

3. VOICE - ${principles.voice.toUpperCase()}
${getPrincipleDefinition('voice', principles.voice)}

REQUIREMENTS:
- Every benefit must include a specific number or timeframe
- Include at least one "lived detail" (something only a real user would know)
- Reference a specific moment of transformation or relief
- Address the primary objection for this audience
- End with urgency that feels real, not manufactured

GENERATE:

1. PRIMARY HEADLINE (8-12 words)
Apply the LAW principle. Include specific number or timeframe.

2. SUBHEADLINE (15-20 words)
Apply the PLAY principle. Add context or agitation.

3. BODY COPY (3-4 sentences, 40-60 words)
Stack all three principles. Include:
- Specific transformation moment
- Lived detail or physical sensation
- Social proof or identity marker

4. CTA BUTTON (2-5 words)
Apply urgency or micro-commitment.

5. ALTERNATIVE HEADLINE (Testing variant)
Different angle, same principles.

FORMAT OUTPUT AS:
HEADLINE: [text]
SUBHEAD: [text]
BODY: [text]
CTA: [text]
ALT HEADLINE: [text]

Then provide brief explanation of principle application.`
}

function buildCustomPrompt(params: GenerateParams, principles: { law: string; play: string; voice: string }): string {
  const brandVoice = params.brand_voice || 'direct, helpful, conversational'
  const objective = params.objective || 'Get them interested'

  return `Generate high-converting copy for this context:

PRODUCT: ${params.product}
AUDIENCE: ${params.audience}
FUNNEL STAGE: ${params.funnel_stage}
BRAND VOICE: ${brandVoice}
OBJECTIVE: ${objective}

APPLY THESE SPECIFIC PRINCIPLES:

1. LAW - ${principles.law.toUpperCase()}
${getPrincipleDefinition('laws', principles.law)}

2. PLAY - ${principles.play.toUpperCase()}
${getPrincipleDefinition('plays', principles.play)}

3. VOICE - ${principles.voice.toUpperCase()}
${getPrincipleDefinition('voice', principles.voice)}

REQUIREMENTS:
- Every benefit must include a specific number or timeframe
- Include at least one "lived detail" (something only a real user would know)
- Reference a specific moment of transformation or relief
- Address the primary objection for this audience
- End with urgency that feels real, not manufactured

GENERATE:

1. PRIMARY HEADLINE (8-12 words)
Apply the LAW principle. Include specific number or timeframe.

2. SUBHEADLINE (15-20 words)
Apply the PLAY principle. Add context or agitation.

3. BODY COPY (3-4 sentences, 40-60 words)
Stack all three principles. Include:
- Specific transformation moment
- Lived detail or physical sensation
- Social proof or identity marker

4. CTA BUTTON (2-5 words)
Apply urgency or micro-commitment.

5. ALTERNATIVE HEADLINE (Testing variant)
Different angle, same principles.

FORMAT OUTPUT AS:
HEADLINE: [text]
SUBHEAD: [text]
BODY: [text]
CTA: [text]
ALT HEADLINE: [text]

Then provide brief explanation of principle application.`
}

function parseResponse(text: string): CopyResult {
  const result: CopyResult = {
    headline: '',
    subhead: '',
    body: '',
    cta: '',
    alt_headline: '',
    principles_used: { law: '', play: '', voice: '' },
    explanation: text,
  }

  let currentField: string | null = null
  let currentContent: string[] = []

  const saveField = () => {
    if (currentField && currentContent.length > 0) {
      const content = currentContent.join('\n').trim()
      if (currentField === 'headline') result.headline = content
      else if (currentField === 'subhead') result.subhead = content
      else if (currentField === 'body') result.body = content
      else if (currentField === 'cta') result.cta = content
      else if (currentField === 'alt_headline') result.alt_headline = content
    }
  }

  const lines = text.split('\n')
  for (const line of lines) {
    const trimmed = line.trim().replace(/^#{1,6}\s*/, '').replace(/\*\*/g, '')
      .replace(/^\d+[.)]\s+(?=(?:HEADLINE|SUBHEAD|BODY|CTA|ALT HEADLINE)\b)/, '')
      .replace(/^(HEADLINE|SUBHEAD|BODY|CTA|ALT HEADLINE)$/, '$1:')
    if (/^(?:-{3,}|_{3,}|`{3}.*)$/.test(trimmed)) continue

    if (/^(?:Explanation|Principle Application|Principles Applied)\b/i.test(trimmed) || /^Why (?:it|this) works\s*(?::|$)/i.test(trimmed)) {
      saveField()
      currentField = null
      currentContent = []
      break
    }

    if (trimmed.startsWith('HEADLINE:')) {
      saveField()
      currentField = 'headline'
      currentContent = [trimmed.replace('HEADLINE:', '').trim()]
    } else if (trimmed.startsWith('SUBHEAD:')) {
      saveField()
      currentField = 'subhead'
      currentContent = [trimmed.replace('SUBHEAD:', '').trim()]
    } else if (trimmed.startsWith('BODY:')) {
      saveField()
      currentField = 'body'
      currentContent = [trimmed.replace('BODY:', '').trim()]
    } else if (trimmed.startsWith('CTA:')) {
      saveField()
      currentField = 'cta'
      currentContent = [trimmed.replace('CTA:', '').trim()]
    } else if (trimmed.startsWith('ALT HEADLINE:')) {
      saveField()
      currentField = 'alt_headline'
      currentContent = [trimmed.replace('ALT HEADLINE:', '').trim()]
    } else if (currentField && trimmed) {
      currentContent.push(trimmed)
    }
  }

  saveField()

  if (!result.headline || !result.subhead || !result.body || !result.cta || !result.alt_headline) {
    throw new Error('The response was incomplete. Please try again to generate all five copy fields.')
  }

  return result
}

export async function generateCopy(params: GenerateParams): Promise<CopyResult> {
  const model = getModel()
  const principles = selectPrinciples(params.funnel_stage)
  const prompt = buildPrompt(params)

  const { text } = await generateText({
    model,
    system: CLAUDE_SYSTEM_PROMPT,
    prompt,
    ...generationSettings(model.modelId, 0.7),
    onFinish: recordGeneration,
  })

  const result = parseResponse(text)
  result.principles_used = principles

  result.ogilvy_score = evaluateWithOgilvy({
    headline: result.headline,
    subhead: result.subhead,
    body: result.body,
    cta: result.cta,
  })

  return result
}

export async function generateVariations(params: GenerateParams, count: number = 3): Promise<CopyResult[]> {
  const model = getModel()

  const principleSets = [
    selectPrinciples(params.funnel_stage),
    { law: 'specificity', play: 'enemy_naming', voice: 'quiet_part_out_loud' },
    { law: 'identity_projection', play: 'transformation_timeline', voice: 'admission_opener' },
    { law: 'risk_reversal', play: 'future_precedent', voice: 'preemptive_objection' },
    { law: 'identity_projection', play: 'enemy_naming', voice: 'preemptive_objection' },
  ]

  const variantPromises = []

  for (let i = 0; i < Math.min(count, principleSets.length); i++) {
    const principles = principleSets[i]
    const customPrompt = buildCustomPrompt(params, principles)

    const promise = generateText({
      model,
      system: CLAUDE_SYSTEM_PROMPT,
      prompt: customPrompt,
      ...generationSettings(model.modelId, 0.7 + i * 0.1),
      onFinish: recordGeneration,
    }).then(({ text }) => ({
      text,
      principles,
      index: i,
    })).catch((error: any) => ({
      error,
      principles,
      index: i,
    }))

    variantPromises.push(promise)
  }

  const settledResults = await Promise.allSettled(variantPromises)

  const results: CopyResult[] = []
  const errors: Array<{ index: number; error: string; type: string }> = []

  for (const settled of settledResults) {
    if (settled.status === 'fulfilled') {
      const { text, principles, index, error } = settled.value as any

      if (error) {
        let errorType = 'unknown'
        let errorMessage = error.message || 'Unknown error'

        if (error.message?.includes('401') || error.message?.includes('authentication')) {
          throw new Error('API authentication failed. Check your API key.')
        } else if (error.message?.includes('429') || error.message?.includes('rate')) {
          errorType = 'rate_limit'
          errorMessage = 'Rate limit exceeded'
        } else if (error.message?.includes('usage') || error.message?.includes('limit')) {
          errorType = 'usage_limit'
          errorMessage = 'API usage limit reached'
        }

        errors.push({ index: index + 1, error: errorMessage, type: errorType })
        console.error(`Variant ${index + 1} failed:`, errorMessage)
        continue
      }

      try {
        const result = parseResponse(text)

        if (!result.headline || !result.body || !result.cta) {
          throw new Error('Missing required fields in parsed response')
        }

        result.principles_used = principles

        result.ogilvy_score = evaluateWithOgilvy({
          headline: result.headline,
          subhead: result.subhead,
          body: result.body,
          cta: result.cta,
        })

        results.push(result)
      } catch (parseError: any) {
        errors.push({
          index: index + 1,
          error: `Parse error: ${parseError.message}`,
          type: 'parse_error',
        })
        console.error(`Variant ${index + 1} parse failed:`, parseError)
      }
    } else {
      errors.push({
        index: -1,
        error: settled.reason?.message || 'Unknown error',
        type: 'unknown',
      })
      console.error('Variant failed:', settled.reason)
    }
  }

  if (results.length === 0) {
    throw new Error(
      `All ${count} variants failed. Errors: ${errors.map(e => e.error).join(', ')}`
    )
  }

  if (errors.length > 0) {
    console.warn(
      `Partial success: ${results.length} of ${count} variants generated.`,
      errors
    )
  }

  return results
}
