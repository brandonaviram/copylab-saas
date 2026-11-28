const fs=require('fs'), ts=require('typescript'), Module=require('module'), path=require('path');
require('@next/env').loadEnvConfig(process.cwd());
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
const file=path.resolve('lib/copylab.ts'); const mod=new Module(file,module); mod.filename=file; mod.paths=module.paths;
mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8')+'\nexport {getModel,buildCustomPrompt,CLAUDE_SYSTEM_PROMPT,selectPrinciples,parseResponse}',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);
module.exports=mod.exports;
if(require.main===module) (async()=>{
const {generateText}=require('ai');const p={product:'Synthetic test: a notebook app that stores notes and supports text search. No measured time savings or customer counts available.',audience:'Freelancers searching their meeting notes',funnel_stage:'awareness'};
const r=await generateText({model:mod.exports.getModel(),system:mod.exports.CLAUDE_SYSTEM_PROMPT,prompt:mod.exports.buildCustomPrompt(p,mod.exports.selectPrinciples(p.funnel_stage)),temperature:0.7,maxOutputTokens:1500,maxRetries:0});
fs.writeFileSync('.aviram/implementation-20261127/raw-response.json',JSON.stringify({text:r.text,finishReason:r.finishReason,usage:r.usage},null,2));console.log(JSON.stringify({text:r.text,finishReason:r.finishReason,usage:r.usage}));
})().catch(e=>{console.error(e.message);process.exitCode=1});
