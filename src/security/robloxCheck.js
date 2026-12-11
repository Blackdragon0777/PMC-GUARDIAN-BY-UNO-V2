async function getGroupIds(userId){
 if(!/^\d{1,20}$/.test(String(userId))) throw new Error('Invalid Roblox user ID');
 const res=await fetch(`https://groups.roblox.com/v2/users/${userId}/groups/roles`,{headers:{'User-Agent':'PMC-GUARDIAN-BY-UNO/2.0'},signal:AbortSignal.timeout(10000)});
 if(!res.ok) throw new Error(`Roblox API HTTP ${res.status}`);
 const body=await res.json(); return (body.data||[]).map(x=>String(x.group?.id)).filter(Boolean);
}
async function check(userId,entries){const groups=await getGroupIds(userId);return entries.filter(x=>x.source==='roblox_group'&&groups.includes(x.value));}
module.exports={getGroupIds,check};
