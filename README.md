# Copy Lab

A local-first writing workspace for finding a product message and refining it into a landing-page draft. Built with Next.js 14, React, TypeScript and the existing GPT-6.2 Sol configuration. Improved preference or conversion is not yet established.

## The journey

1. Enter a website and press Enter or Get started. Import and product understanding run together; the brief appears automatically. Alternatively, expand Or paste page text and use that text. The original passage remains editable under Original copy for comparison.
2. Review the product/audience interpretation and exact source quotes. Correct the brief and optionally answer one useful question.
3. Choose among three message premises with rough headlines, evidence references and reader uncertainties.
4. Edit the draft directly or request a revision to one field. Accept or reject the proposal; other fields are preserved.
5. Compare with the original, record your preference and reason, and download the copy or complete project. Open a saved project to resume it.

The original principle-based generator remains at `/classic` for comparison. No numerical quality score is shown in the new workspace. Editorial observations come from the writer model and are not independent fact checks. Source matching proves a quote was present, not that a source claim is true.

## Run locally

Use Node.js 20+ and install dependencies with `npm install`. Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` (preferred) or `ANTHROPIC_API_KEY`.

```sh
npm run dev
npm test
npx tsc --noEmit
npm run build
```

Open http://127.0.0.1:3000. GPT-6.2 Sol uses medium reasoning with a 6,000-output-token cap. Anthropic-only fallback remains Claude Sonnet 4; the new live journey has been verified with Sol only. Each writing action makes one request with no automatic retries and a 90-second timeout.

## Data and boundaries

- One project is saved in this browser's localStorage. No project database, account sync or analytics upload is added.
- Reading a source or generating/revising copy sends the relevant source/brief/draft to the configured model provider. Request payloads are bounded; provider usage/model receipts are logged without the copy itself.
- Website submission fetches the page, then makes one understanding request using the freshly imported text. Progress reflects those actual stages. A failed reading retains the imported text and offers a reading-only retry. Motion stays within the workspace and respects reduced-motion preferences.
- Import fetches public HTTPS HTML only, pins resolved public IPv4 addresses and checks every redirect. Private/IP-literal destinations, non-HTTPS URLs, oversized responses and long requests are rejected. It does not execute a website's JavaScript; pasted text is the fallback for inaccessible pages.
- Drafts and saved versions retain the brief, direction and original used to create them. Changing a source invalidates its old directions while preserving drafts and their context.
- Guidance is visible and editable. Revision decisions are recorded, not silently promoted into global prompt rules. Up to 100 versions and 300 decision events are retained; export periodically for longer archives.
- Storage errors are visible, and project download remains available. The exported JSON includes the source and copy, so treat it as project data.
- Preference, publish intent, actual publication, reader comprehension and conversion are separate. Export/copy actions do not count as preference or publication.

## Verification

`tests/workspace.cjs` covers source references, malformed model output, scoped/stale revisions, exact text snapshots, project restoration and URL boundaries. Existing parser tests cover the original generator. `tests/source-flow.cjs` exercises the component's event handlers with isolated hook state: automatic reading of fresh imported text, domain normalization, duplicate submission prevention, import failure and reading-only retry. It does not replace browser rendering checks.

`/verify-workspace` is development-only and uses deterministic data with no model calls and a separate storage key. It supports failure injection. `scripts/verify-direction-workspace.cjs <existing-system-chrome-cdp-port>` exercises the full fixture journey and restores viewport overrides afterward. It is intended for a dedicated local test tab. The optional `--live` stages are guarded by a four-submission receipt in `.aviram/direction-workspace-20261128/`; they do not silently retry paid requests.

Evidence and known limitations: `.aviram/direction-workspace-20261128/`.

## Main files

- `components/DirectionWorkspace.tsx`: source, direction, editing and decision UI.
- `lib/workspace.ts`: shared project contract, output validators and revision invariant.
- `lib/page-source.ts`: bounded, public-only page import.
- `lib/workspace-model.ts`: the four writing tasks.
- `app/workspace-actions.ts`: server-action error boundary.

This implementation is a local prototype, not a deployment. Validate reader preference on real projects before promoting a prompt or model as better. Public deployment also needs appropriate access and paid-generation controls.
