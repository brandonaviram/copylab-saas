/**
 * Ogilvy Principles Integration for Copy Lab
 * Evaluation and scoring based on David Ogilvy's advertising principles
 */

export interface OgilvyScore {
  overall: number // 0-100
  checks: {
    headline_benefit: { score: number; reason: string }
    specificity: { score: number; reason: string }
    credibility: { score: number; reason: string }
    story_appeal: { score: number; reason: string }
    sells_not_entertains: { score: number; reason: string }
  }
  strengths: string[]
  improvements: string[]
  rewrite_suggestion?: string
}

/**
 * Ogilvy's headline power words
 */
export const OGILVY_POWER_WORDS = {
  news: ['how to', 'new', 'now', 'announcing', 'introducing', 'suddenly', 'finally', 'at last'],
  urgency: ['quick', 'easy', 'wanted', 'bargain', 'hurry', 'last chance', 'limited'],
  intrigue: ['amazing', 'remarkable', 'revolutionary', 'the truth about', 'secrets', 'discover'],
}

/**
 * Anti-patterns Ogilvy warned against
 */
export const OGILVY_ANTI_PATTERNS = [
  'revolutionary',
  'game-changing',
  'world-class',
  'best-in-class',
  'cutting-edge',
  'synergy',
  'leverage',
  'paradigm',
  'holistic',
  'robust',
]

/**
 * Check for specificity (numbers, timeframes, concrete details)
 */
function checkSpecificity(text: string): { score: number; reason: string } {
  const patterns = {
    numbers: /\b\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:%|percent|days?|hours?|minutes?|seconds?|weeks?|months?|years?))?\b/gi,
    timeframes: /\b(?:day|week|month|year)\s*\d+\b/gi,
    nonRoundNumbers: /\b(?!10|20|30|40|50|100|1000)\d{2,}\b/g,
  }

  const numberMatches = text.match(patterns.numbers) || []
  const timeframeMatches = text.match(patterns.timeframes) || []
  const nonRoundMatches = text.match(patterns.nonRoundNumbers) || []

  const hasNumbers = numberMatches.length > 0
  const hasTimeframes = timeframeMatches.length > 0
  const hasNonRound = nonRoundMatches.length > 0

  if (hasNonRound && hasTimeframes) {
    return { score: 100, reason: 'Excellent specificity with non-rounded numbers and timeframes' }
  }
  if (hasNumbers && hasTimeframes) {
    return { score: 80, reason: 'Good specificity with numbers and timeframes' }
  }
  if (hasNumbers) {
    return { score: 60, reason: 'Has numbers but could add timeframes' }
  }
  return { score: 20, reason: 'Lacks specific numbers - add concrete data' }
}

/**
 * Check headline for benefit promise
 */
function checkHeadlineBenefit(headline: string): { score: number; reason: string } {
  const benefitPatterns = [
    /how to/i,
    /get\s+(?:more|better|faster)/i,
    /stop\s+\w+ing/i,
    /without\s+\w+ing/i,
    /in\s+\d+\s+(?:days?|hours?|minutes?|weeks?)/i,
    /save\s+(?:time|money|\d+)/i,
    /\d+\s*%/,
    /finally/i,
  ]

  const hasPowerWord = OGILVY_POWER_WORDS.news.some(word =>
    headline.toLowerCase().includes(word)
  )

  const hasBenefitPattern = benefitPatterns.some(pattern => pattern.test(headline))
  const wordCount = headline.split(/\s+/).length

  let score = 0
  let reasons: string[] = []

  if (hasBenefitPattern) {
    score += 40
    reasons.push('promises a benefit')
  }
  if (hasPowerWord) {
    score += 30
    reasons.push('uses power words')
  }
  if (wordCount >= 6 && wordCount <= 12) {
    score += 20
    reasons.push('optimal length (6-12 words)')
  }
  if (!headline.endsWith('.')) {
    score += 10
    reasons.push('no period (good)')
  }

  if (score === 0) {
    return { score: 10, reason: 'Headline lacks clear benefit - what does the reader get?' }
  }

  return { score, reason: reasons.join(', ') }
}

/**
 * Check for borrowed credibility
 */
function checkCredibility(text: string): { score: number; reason: string } {
  const credibilityPatterns = [
    /\b(?:used by|trusted by|chosen by)\s+\d+/i,
    /\b(?:as seen in|featured in)\b/i,
    /\b(?:according to|research shows|studies show)\b/i,
    /"[^"]+"/,  // Quoted testimonials
    /\b\d+(?:,\d{3})*\+?\s+(?:customers?|users?|teams?|companies)/i,
  ]

  const hasCredibility = credibilityPatterns.some(pattern => pattern.test(text))
  const hasQuote = /"[^"]{20,}"/.test(text)
  const hasNumbers = /\b\d{3,}\b/.test(text)

  if (hasQuote && hasNumbers) {
    return { score: 100, reason: 'Strong third-party credibility with quotes and data' }
  }
  if (hasCredibility) {
    return { score: 70, reason: 'Has credibility markers' }
  }
  if (hasNumbers) {
    return { score: 40, reason: 'Has some data but needs third-party validation' }
  }
  return { score: 20, reason: 'Add testimonials, user counts, or third-party proof' }
}

/**
 * Check for story appeal / memorable element
 */
function checkStoryAppeal(text: string): { score: number; reason: string } {
  const storyPatterns = [
    /\b(?:imagine|picture|remember when)\b/i,
    /\b(?:the moment|the day|that feeling when)\b/i,
    /\b(?:like|as if|feels like)\b/i,
    /\b(?:before|after)\b.*\b(?:before|after)\b/i, // Before/after structure
  ]

  const hasConcreteDetail = /\b(?:\d+:\d+\s*(?:am|pm)|day \d+|week \d+)\b/i.test(text)
  const hasStoryPattern = storyPatterns.some(pattern => pattern.test(text))
  const hasContrast = /\b(?:but|however|instead|not|without)\b/i.test(text)

  let score = 0
  let reasons: string[] = []

  if (hasConcreteDetail) {
    score += 40
    reasons.push('vivid detail')
  }
  if (hasStoryPattern) {
    score += 30
    reasons.push('story structure')
  }
  if (hasContrast) {
    score += 20
    reasons.push('creates tension')
  }

  if (score === 0) {
    return { score: 20, reason: 'Add a memorable detail or "eyepatch" element' }
  }

  return { score, reason: reasons.join(', ') }
}

/**
 * Check if copy sells vs. entertains
 */
function checkSellsNotEntertains(text: string): { score: number; reason: string } {
  const hasAntiPattern = OGILVY_ANTI_PATTERNS.some(word =>
    text.toLowerCase().includes(word)
  )

  const vagueSuperlatives = /\b(?:amazing|incredible|awesome|fantastic|wonderful|great|best)\b/gi
  const vagueCount = (text.match(vagueSuperlatives) || []).length

  const hasCTA = /\b(?:get|start|try|buy|order|sign up|subscribe|download|learn|discover)\b/i.test(text)
  const hasSpecificBenefit = /\b(?:save|cut|reduce|increase|get|earn|make)\s+(?:\d+|\$)/.test(text)

  let score = 100
  let issues: string[] = []

  if (hasAntiPattern) {
    score -= 30
    issues.push('contains jargon')
  }
  if (vagueCount > 2) {
    score -= 20
    issues.push('too many vague superlatives')
  }
  if (!hasCTA) {
    score -= 20
    issues.push('no clear call to action')
  }
  if (!hasSpecificBenefit) {
    score -= 15
    issues.push('benefit not quantified')
  }

  if (issues.length === 0) {
    return { score: 100, reason: 'Focused on selling with specific benefits' }
  }

  return { score: Math.max(score, 10), reason: issues.join(', ') }
}

/**
 * Main evaluation function
 */
export function evaluateWithOgilvy(copy: {
  headline: string
  subhead?: string
  body: string
  cta: string
}): OgilvyScore {
  const fullText = `${copy.headline} ${copy.subhead || ''} ${copy.body} ${copy.cta}`

  const checks = {
    headline_benefit: checkHeadlineBenefit(copy.headline),
    specificity: checkSpecificity(fullText),
    credibility: checkCredibility(fullText),
    story_appeal: checkStoryAppeal(fullText),
    sells_not_entertains: checkSellsNotEntertains(fullText),
  }

  // Weighted average (headline matters most - "80 cents of your dollar")
  const weights = {
    headline_benefit: 0.3,
    specificity: 0.25,
    credibility: 0.15,
    story_appeal: 0.15,
    sells_not_entertains: 0.15,
  }

  const overall = Math.round(
    Object.entries(checks).reduce((sum, [key, { score }]) => {
      return sum + score * weights[key as keyof typeof weights]
    }, 0)
  )

  // Generate insights
  const strengths: string[] = []
  const improvements: string[] = []

  Object.entries(checks).forEach(([key, { score, reason }]) => {
    if (score >= 70) {
      strengths.push(reason)
    } else if (score < 50) {
      improvements.push(reason)
    }
  })

  return {
    overall,
    checks,
    strengths,
    improvements,
  }
}

/**
 * Ogilvy principles for system prompt injection
 */
export const OGILVY_SYSTEM_PROMPT_ADDITION = `

OGILVY PRINCIPLES (apply to all copy):

1. HEADLINES CARRY 80%
   - 5x more people read headlines than body copy
   - Promise a specific benefit
   - Use power words: HOW TO, NEW, NOW, ANNOUNCING
   - 6-12 words optimal
   - Never end with a period

2. SPECIFICITY SELLS
   - Use non-rounded numbers (7 seconds, 23 days, not 10 or 30)
   - Include exact timeframes
   - "Day 3: redness fades. Day 7: texture smooths."

3. BORROW CREDIBILITY
   - Third-party proof > self-proclaimed greatness
   - Quote real users, cite real data
   - "2,847 teams cut meeting time 47%"

4. STORY APPEAL
   - One memorable element that creates questions
   - The eyepatch, the electric clock
   - Vivid details only real users would know

5. SELL, DON'T ENTERTAIN
   - "If it doesn't sell, it's not creative"
   - Cut jargon: revolutionary, game-changing, synergy
   - Facts > adjectives

ANTI-PATTERNS (never use):
- Vague superlatives without proof
- Corporate jargon
- Headlines that require thinking
- Cleverness over clarity
`
