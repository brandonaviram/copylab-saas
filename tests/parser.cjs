const assert=require('node:assert/strict');
const {parseResponse}=require('../scripts/diagnose.cjs');
const fs=require('fs');
const captured=JSON.parse(fs.readFileSync('tests/fixtures/markdown-response.json')).text;
assert.match(parseResponse(captured).headline,/Find Notes/);
assert.equal(parseResponse(captured).alt_headline,'Stop Wasting 17 Minutes on Note Hunts');
for(const label of [x=>x+':',x=>'**'+x+':**',x=>'**'+x+'**:']){
 const raw=['HEADLINE','SUBHEAD','BODY','CTA','ALT HEADLINE'].map(x=>label(x)+' '+x+' value').join('\n')+'\nExplanation: rationale';
 assert.equal(parseResponse(raw).alt_headline,'ALT HEADLINE value');
}
assert.throws(()=>parseResponse('BODY: Missing headline'));
console.log('Parser regressions passed');
assert.equal(parseResponse('**HEADLINE**\nOne\n**SUBHEAD**\nSub\n**BODY**\nLine one\nLine two\n**CTA**\nGo\n**ALT HEADLINE**\nTwo\n---\n**EXPLANATION**\nWhy').body,'Line one\nLine two');
assert.equal(parseResponse('HEADLINE: One\nSUBHEAD: Sub\nBODY: Body\nCTA: Go\nALT HEADLINE: Two\n---\nExplanation: Why').alt_headline,'Two');

assert.throws(()=>parseResponse("HEADLINE: One\nBODY: Body\nCTA: Go"));
assert.equal(parseResponse(captured.replace("**HEADLINE**:","1. **HEADLINE**:")).headline, "Find Notes in 7 Seconds, Not 7 Minutes");

// Sol can label its requested rationale "Why it works" after the copy fields.
assert.equal(parseResponse('HEADLINE: One\nSUBHEAD: Sub\nBODY: Body\nCTA: Go\nALT HEADLINE: Get past “looks good” after launch without booking calls\n\n**Why it works:** The headline casts the reader as a founder who listens.').alt_headline, 'Get past “looks good” after launch without booking calls');
