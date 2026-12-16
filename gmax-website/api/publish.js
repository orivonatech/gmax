const {validSession,json,originOk}=require('./_auth');
const REPO=()=>process.env.GITHUB_REPO||'orivonatech/gmax';const BRANCH=()=>process.env.GITHUB_BRANCH||'main';const PATH='gmax-website/data/content.json';const BACKUP='gmax-website/data/content.backup.json';
async function gh(path){const r=await fetch('https://api.github.com/repos/'+REPO()+'/contents/'+path+'?ref='+BRANCH(),{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'GMAX-Admin'}});const d=await r.json();if(!r.ok)throw Error(d.message||'GitHub request failed');return d}
async function put(path,content,message,sha){const r=await fetch('https://api.github.com/repos/'+REPO()+'/contents/'+path,{method:'PUT',headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'GMAX-Admin','Content-Type':'application/json'},body:JSON.stringify({message,content:Buffer.from(content).toString('base64'),branch:BRANCH(),sha})});const d=await r.json();if(!r.ok)throw Error(d.message||'GitHub update failed');return d}
function validUrl(value){
  const raw=String(value||'').trim();
  if(!raw)return true;
  if(raw.startsWith('#')||raw.startsWith('/')||raw.startsWith('./')||raw.startsWith('../')||/^(mailto|tel):/i.test(raw))return true;
  try{const u=new URL(raw,'https://g-maxwebsite.vercel.app/');return u.protocol==='https:'||u.protocol==='http:'}catch(e){return false}
}
function validatePricing(d){
  if(!d.pricing||typeof d.pricing!=='object'||Array.isArray(d.pricing))throw Error('Invalid pricing content');
  for(const group of ['promo','volume','daily','mup']){
    const rows=d.pricing[group];if(!Array.isArray(rows)||rows.length>200)throw Error('Invalid pricing group: '+group);
    for(const row of rows){
      if(!Array.isArray(row)||row.length<2||row.length>4||row.some((v,i)=>typeof v!=='string'||v.length>[100,100,500,80][i]))throw Error('Invalid pricing package: '+group);
    }
  }
}
function validate(d){if(!d||typeof d!=='object'||!d.homepage||!d.about||!Array.isArray(d.services)||!d.pricing||!Array.isArray(d.faq)||!d.contact||!Array.isArray(d.images))throw Error('Invalid website content');if(JSON.stringify(d).length>250000)throw Error('Content is too large');validatePricing(d);const layout=d.homepage.layout;if(!Array.isArray(layout)||!layout.length)throw Error('Homepage layout must contain at least one section');const allowed=['hero','about','commitments','services','principles','everywhere','pricing','faq','contact','custom'],ids=new Set();layout.forEach(s=>{if(!s||typeof s!=='object'||!s.id||!allowed.includes(s.type))throw Error('Invalid homepage section');if(ids.has(String(s.id)))throw Error('Duplicate homepage section id');ids.add(String(s.id));if(s.type==='principles'&&s.enabled!==false){const p=d.homepage.principles;if(!p||['title','stability','flexibility','dedication'].some(k=>typeof p[k]!=='string'||!p[k].trim())||(p.subtitle!==undefined&&typeof p.subtitle!=='string'))throw Error('Why Choose G-MAX requires a heading and all three principles')};if(s.type==='custom'&&(!String(s.title||'').trim()||!String(s.text||s.content||'').trim()))throw Error('Custom sections need a title and content')});if(!layout.some(s=>s.type==='hero'&&s.enabled!==false))throw Error('Homepage needs an enabled Hero section');if(!layout.some(s=>s.type==='contact'&&s.enabled!==false))throw Error('Homepage needs an enabled Contact Us section');const seo=d.site?.seo||{};for(const key of ['title','description','canonicalUrl','ogTitle','ogDescription','ogImage','robots','themeColor']){if(seo[key]!==undefined&&typeof seo[key]!=='string')throw Error('Invalid SEO setting: '+key)}if(String(seo.title||'').length>70||String(seo.description||'').length>320||String(seo.ogTitle||'').length>70||String(seo.ogDescription||'').length>320||String(seo.canonicalUrl||'').length>300||String(seo.ogImage||'').length>500)throw Error('SEO setting is too long');if(seo.canonicalUrl&& !/^https:\/\//i.test(seo.canonicalUrl))throw Error('Canonical URL must use HTTPS');if(seo.robots&&!['index,follow','noindex,nofollow','index,nofollow','noindex,follow'].includes(seo.robots))throw Error('Invalid robots policy');
const urlValues=[
  d.site?.logo,d.favicon,d.homepage?.heroImage,d.homepage?.heroButton?.url,
  ...(d.homepage?.heroSlides||[]).map(x=>x?.url),
  ...(d.homepage?.layout||[]).map(x=>x?.buttonUrl),
  ...(d.services||[]).map(x=>x?.url),
  ...(d.site?.nav||[]).map(x=>x?.url),
  ...(d.site?.social||[]).map(x=>x?.url),
  seo.canonicalUrl,seo.ogImage
];
if(urlValues.some(v=>v&&!validUrl(v)))throw Error('Invalid website URL setting');
return d}
module.exports=async function(req,res){if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});if(!validSession(req)||!originOk(req))return json(res,403,{error:'Unauthorized'});if(!process.env.GITHUB_TOKEN)return json(res,500,{error:'GITHUB_TOKEN is not configured'});try{let body=typeof req.body==='string'?JSON.parse(req.body):(req.body||{});const data=validate(body),current=await gh(PATH),currentRaw=Buffer.from(current.content,'base64').toString('utf8'),now=new Date().toISOString();data.version=Number(data.version||1)+1;data.status='published';data.updatedAt=now;data.publishedBy='admin';const nextRaw=JSON.stringify(data,null,2)+'\n';let backup;try{backup=await gh(BACKUP)}catch(e){backup=null}if(backup)await put(BACKUP,currentRaw,'chore: backup published G-MAX content',backup.sha);else{const r=await fetch('https://api.github.com/repos/'+REPO()+'/contents/'+BACKUP,{method:'PUT',headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'GMAX-Admin','Content-Type':'application/json'},body:JSON.stringify({message:'chore: create G-MAX content backup',content:Buffer.from(currentRaw).toString('base64'),branch:BRANCH()})});if(!r.ok)throw Error('Could not create content backup')}await put(PATH,nextRaw,'content: publish G-MAX website changes',current.sha);return json(res,200,{ok:true,content:data,updatedAt:now})}catch(e){return json(res,500,{error:e.message||'Publish failed'})}};