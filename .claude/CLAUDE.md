# Copy Lab

> Principle-based copywriting system that generates high-converting copy using Claude API.

## Project Overview

Copy Lab applies proven conversion principles (Laws, Plays, Voice Moves) to generate copy for different funnel stages. It's a SaaS product built on Next.js with Anthropic's Claude API.

## Technical Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **API**: Anthropic Claude API (claude-sonnet-4-20250514)
- **Core Logic**: `lib/copylab.ts` — generation, `lib/ogilvy.ts` — evaluation
- **Deployment**: Vercel

## Architecture Decisions

### Ogilvy Scoring Integration (2025-12-27)
- **Decision**: Added Ogilvy principles evaluation to all generated copy
- **Rationale**: Research showed Ogilvy's principles (1985) still represent gold-standard copywriting
- **Implementation**:
  - `lib/ogilvy.ts` — 5-check scoring system
  - System prompt injection with Ogilvy principles
  - UI component showing score breakdown
- **Weights**: Headline benefit (30%), Specificity (25%), Credibility (15%), Story appeal (15%), Sells not entertains (15%)

### Principle-Based Generation
- **Decision**: 3-layer principle system (Laws, Plays, Voice Moves)
- **Rationale**: Copywriting isn't random — it's repeatable patterns that work
- **Location**: `PRINCIPLE_DEFINITIONS` object in `lib/copylab.ts`

### Parallel Variation Generation
- **Decision**: Generate multiple variants in parallel with different principle combinations
- **Rationale**: A/B testing requires options; parallel execution is faster
- **Implementation**: `generateVariations()` uses `Promise.allSettled` for resilience

## Code Conventions

### File Organization
```
copylab-saas/
├── app/           # Next.js app router pages
├── components/    # React components
├── lib/           # Core logic (copylab.ts, ogilvy.ts)
└── .claude/       # Project-specific Claude context
```

### Component Pattern
- Components in `components/` directory
- Props interfaces inline
- Tailwind for styling (dark theme, minimal aesthetic)

### Copy Result Structure
All generated copy follows this interface:
```typescript
interface CopyResult {
  headline: string
  subhead: string
  body: string
  cta: string
  alt_headline: string
  principles_used: { law: string; play: string; voice: string }
  ogilvy_score?: OgilvyScore
}
```

## Ogilvy Integration

### Scoring Criteria (lib/ogilvy.ts)

1. **headline_benefit** (30% weight)
   - Checks for benefit promises, power words, optimal length (6-12 words)
   - Power words: HOW TO, NEW, NOW, ANNOUNCING, INTRODUCING

2. **specificity** (25% weight)
   - Non-rounded numbers (7, 23, 91 — not 10, 20, 100)
   - Exact timeframes (Day 3, Week 2)
   - Concrete details

3. **credibility** (15% weight)
   - Third-party proof (testimonials, data, quotes)
   - User counts, external validation

4. **story_appeal** (15% weight)
   - Memorable elements ("eyepatch" factor)
   - Before/after structure
   - Vivid details

5. **sells_not_entertains** (15% weight)
   - No jargon (revolutionary, game-changing, synergy)
   - Clear CTA
   - Quantified benefits

### Anti-Patterns to Avoid
```typescript
const OGILVY_ANTI_PATTERNS = [
  'revolutionary', 'game-changing', 'world-class',
  'best-in-class', 'cutting-edge', 'synergy',
  'leverage', 'paradigm', 'holistic', 'robust'
]
```

## Key Principles (Reference)

### Headlines Carry 80%
> "Five times as many people read the headline as read the body copy."

### Long Copy Sells
> "Only amateurs use short copy." — Interested prospects want details.

### Specificity > Vagueness
Use "Day 3: redness fades" not "results in days"

### Borrow Credibility
Third-party proof > self-proclaimed greatness

### Story Appeal
One memorable element that creates questions (the eyepatch, the electric clock)

## Workflow Patterns

### Adding New Evaluation Criteria
1. Add check function in `lib/ogilvy.ts`
2. Add to `checks` object in `evaluateWithOgilvy()`
3. Add weight to weighted average calculation
4. Update UI in `CopyResult.tsx` if new display needed

### Testing Copy Lab
```bash
npm run build  # Verify TypeScript compiles
npm run dev    # Local development
```

## Related Resources

- **Brain knowledge**: `~/strategy/projects/brain/10-knowledge/principles/ogilvy-*.md`
- **Slash command**: `/ogilvy-check` (global and Brain)
- **Full Ogilvy research**: 5 parallel agents extracted principles from multiple sources

## Session History

### 2025-12-27 — Ogilvy Integration
- Parallel research (5 agents) on David Ogilvy's advertising principles
- Created comprehensive Brain knowledge files
- Built evaluation system into Copy Lab
- Added Ogilvy score UI component
- Created `/ogilvy-check` slash command (global + Brain)
