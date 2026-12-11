const settings=require('../../config/settings.json');
const store=require('./denylistStore');
const roblox=require('./robloxCheck');
const {sendLog}=require('../logging/logger');
async function applyRestrictions(member){
 const cfg=settings.denylist||{}; const roleId=cfg.redFlagRoleId;
 if(roleId){const role=await member.guild.roles.fetch(roleId).catch(()=>null);const me=member.guild.members.me;
  if(role&&me&&me.roles.highest.comparePositionTo(role)>0) await member.roles.add(role,'Confirmed denylist match; pending staff review').catch(e=>console.error('RED FLAG role:',e.message));}
 const ids=new Set(cfg.restrictedChannelIds||[]);
 for(const catId of cfg.restrictedCategoryIds||[]){for(const ch of member.guild.channels.cache.values())if(ch.parentId===catId)ids.add(ch.id);}
 for(const id of ids){const ch=await member.guild.channels.fetch(id).catch(()=>null);if(!ch?.permissionOverwrites)continue;
  if(id===cfg.verificationChannelId||id===cfg.appealChannelId)continue;
  await ch.permissionOverwrites.edit(member.id,{ViewChannel:false},{reason:'Confirmed denylist match pending staff review'}).catch(()=>{});
 }
}
async function screenMember(member, options = {}){
 const entries=store.all(), confirmed=[]; const discord=entries.filter(x=>x.source==='discord_user'&&x.value===member.id);
 if(discord.length)confirmed.push(...discord);
 const authorizedGuildIds = Array.isArray(options.authorizedGuildIds) ? options.authorizedGuildIds : null;
 let discordGuildStatus = 'UNVERIFIED — member-authorized OAuth2 verification required.';
 if (authorizedGuildIds) {
  const guildSet = new Set(authorizedGuildIds.map(String));
  const guildMatches = entries.filter(x=>x.source==='discord_guild' && guildSet.has(String(x.value)));
  if (guildMatches.length) confirmed.push(...guildMatches);
  discordGuildStatus = guildMatches.length ? `CONFIRMED — ${guildMatches.length} matching community record(s).` : 'CHECKED — no matching denylisted community found.';
 }
 const link=store.getRobloxLink(member.id); let robloxStatus=link?'CHECKING':'UNVERIFIED';
 if(link){try{confirmed.push(...await roblox.check(link.robloxUserId,entries));robloxStatus='CHECKED';}catch(e){robloxStatus=`UNVERIFIED (${e.message})`;}}
 // Discord guild membership is not exposed by a bot token; do not infer it.
 if(confirmed.length){await applyRestrictions(member);await sendLog(member.client,'blacklist','CONFIRMED DENYLIST MATCH',`Member: <@${member.id}>\nUser ID: ${member.id}\nMatches: ${confirmed.map(x=>`${x.source}: ${x.value} — ${x.reason}`).join('\n')}\nRoblox check: ${robloxStatus}\nDiscord community check: ${discordGuildStatus}\nRED FLAG applied where configured. Staff review required.`,0xFF0000);}
 return {confirmed,robloxStatus,discordGuildStatus};
}
module.exports={screenMember,applyRestrictions};
