const fs = require('node:fs');
const path = require('node:path');
const base = path.join(__dirname, '../../data');
const files = { entries: path.join(base,'denylist.json'), links: path.join(base,'roblox-links.json'), reviews: path.join(base,'denylist-reviews.json') };
function load(file) { fs.mkdirSync(base,{recursive:true}); if(!fs.existsSync(file)) fs.writeFileSync(file,'[]'); try { const x=JSON.parse(fs.readFileSync(file,'utf8')); return Array.isArray(x)?x:[]; } catch { return []; } }
function save(file, rows) { fs.mkdirSync(base,{recursive:true}); const tmp=file+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(rows,null,2)); fs.renameSync(tmp,file); }
const all=()=>load(files.entries);
function add(source,value,reason,moderatorId){const rows=all(); value=String(value).trim(); if(rows.some(x=>x.source===source&&x.value===value)) return false; rows.push({id:`DL-${Date.now()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`,source,value,reason,moderatorId,createdAt:new Date().toISOString()});save(files.entries,rows);return true;}
function remove(idOrValue){const rows=all(), next=rows.filter(x=>x.id!==idOrValue&&x.value!==idOrValue);save(files.entries,next);return rows.length!==next.length;}
function addRobloxLink(discordId,robloxUserId,moderatorId){const rows=load(files.links).filter(x=>x.discordId!==discordId);rows.push({discordId,robloxUserId:String(robloxUserId),verifiedBy:moderatorId,updatedAt:new Date().toISOString()});save(files.links,rows);}
function getRobloxLink(discordId){return load(files.links).find(x=>x.discordId===discordId)||null;}
function review(data){const rows=load(files.reviews);rows.push({...data,createdAt:new Date().toISOString()});save(files.reviews,rows);}
module.exports={all,add,remove,addRobloxLink,getRobloxLink,review};
