import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
const root=resolve(import.meta.dirname,'..');
// Scan this standalone repository by default; use an explicit source directory for provenance review.
const source=process.argv[2] ? resolve(process.argv[2]) : root;
const patterns=[
 ['private-key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
 ['github-token',/(?:ghp_|github_pat_)[A-Za-z0-9_]{25,}/],
 ['google-api-key',/AIza[A-Za-z0-9_-]{30,}/],
 ['aws-access-key',/AKIA[A-Z0-9]{16}/],
 ['laravel-app-key',/^APP_KEY=base64:.+/m],
 ['credential-assignment',/(?:password|client_secret|private_key|access_token)\s*["']?\s*[:=]\s*["'][^"'\r\n]{12,}["']/i],
 ['email',/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i]
];
const findings=[];
function scan(text,path,revision='working-tree') {
 for(const [kind,pattern] of patterns) if(pattern.test(text)) findings.push({kind,path,revision});
}
function walk(dir) {
 for(const e of readdirSync(dir,{withFileTypes:true})) {
  if(['node_modules','dist','.git'].includes(e.name)) continue;
  const p=join(dir,e.name);
  if(e.isDirectory()) walk(p); else if(!e.name.endsWith('.log')) scan(readFileSync(p,'utf8'),p.slice(root.length+1));
 }
}
walk(root);
const revisions=execFileSync('git',['rev-list','--all'],{cwd:source,encoding:'utf8'}).trim().split('\n').filter(Boolean);
const seen=new Set(); let blobs=0;
for(const revision of revisions) {
 const entries=execFileSync('git',['ls-tree','-r',revision],{cwd:source,encoding:'utf8',maxBuffer:64*1024*1024}).trim().split('\n');
 for(const entry of entries) {
  const match=/^\d+ blob ([a-f0-9]+)\t(.*)$/.exec(entry);
  if(!match || seen.has(match[1])) continue;
  seen.add(match[1]); blobs++;
  const body=execFileSync('git',['cat-file','blob',match[1]],{cwd:source,maxBuffer:128*1024*1024});
  if(!body.includes(0)) scan(body.toString('utf8'),match[2],revision);
 }
}
const packages=[];
function licenses(dir) {
 for(const e of readdirSync(dir,{withFileTypes:true})) {
  if(e.name.startsWith('.')||!e.isDirectory()) continue;
  const p=join(dir,e.name);
  if(e.name.startsWith('@')) {licenses(p);continue;}
  try {const j=JSON.parse(readFileSync(join(p,'package.json'),'utf8'));packages.push({name:j.name,version:j.version,license:j.license??'UNKNOWN'});}catch{}
  try{licenses(join(p,'node_modules'));}catch{}
 }
}
licenses(join(root,'node_modules'));
writeFileSync(join(root,'AUDIT-RESULTS.json'),JSON.stringify({revisions:revisions.length,uniqueBlobs:blobs,findings,packages},null,2)+'\n');
console.log(JSON.stringify({revisions:revisions.length,uniqueBlobs:blobs,findings:findings.length,packages:packages.length}));
