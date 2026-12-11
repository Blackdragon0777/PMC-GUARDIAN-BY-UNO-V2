const {Events}=require('discord.js');
const {sendLog}=require('../logging/logger');
const {analyzeAccount}=require('../security/altDetection');
const {isBlacklisted}=require('../security/blacklist');
const {screenMember}=require('../security/screening');
const {EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle}=require('discord.js');
module.exports=client=>client.on(Events.GuildMemberAdd,async member=>{try{
 if(isBlacklisted(member.id)){const msg=`Member: <@${member.id}>\nUser ID: ${member.id}\nStatus: Blacklisted user rejoined\nAction: Staff review required`;await sendLog(client,'blacklist','BLACKLISTED MEMBER DETECTED',msg,0xFF0000);await sendLog(client,'securityAlerts','BLACKLIST ALERT',msg,0xFF0000);}
 const risk=analyzeAccount(member);const report=`Member: <@${member.id}>\nUser ID: ${member.id}\nServer: ${member.guild.name}\nAccount age: ${risk.accountAgeDays} days\nRisk score: ${risk.riskScore}/100 (${risk.riskLevel})\nIndicators: ${risk.indicators.join(', ')||'None'}\nNo automatic punishment applied.`;
 await sendLog(client,'memberJoin','NEW MEMBER JOINED',report);if(risk.requiresReview){await sendLog(client,'suspiciousAccounts','SUSPICIOUS ACCOUNT REVIEW',report,0xFFA500);await sendLog(client,'altDetection','ALTERNATIVE ACCOUNT RISK ASSESSMENT',report,0xFFA500);}
 await screenMember(member);
 const baseUrl = process.env.PUBLIC_BASE_URL;
 if (baseUrl) {
  const embed = new EmbedBuilder().setColor(0xDDAF53).setTitle('PMC GUARDIAN — Community Verification')
   .setDescription('Please authorize Discord community screening so GUARDIAN can compare your current server memberships against the PMC denylist. This is optional member-authorized access; GUARDIAN cannot inspect your server list without your permission. If you do not authorize, the result remains UNVERIFIED.')
   .setFooter({text:'PMC GUARDIAN BY UNO'}).setTimestamp();
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Authorize with Discord').setStyle(ButtonStyle.Link).setURL(`${baseUrl.replace(/\/$/, '')}/auth/discord`));
  await member.send({embeds:[embed],components:[row]}).catch(()=>{});
 }
 }catch(e){console.error('Member monitoring error:',e);}});
