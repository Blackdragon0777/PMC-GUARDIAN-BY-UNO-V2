const { Events } = require('discord.js');
const { sendLog } = require('../logging/logger');

const joinHistory = new Map();
const alertCooldown = new Map();

const JOIN_THRESHOLD = 8;
const TIME_WINDOW = 15_000;
const ALERT_COOLDOWN = 60_000;

module.exports = (client) => {

    client.on(Events.GuildMemberAdd, async (member) => {
        try {
            const guildId = member.guild.id;
            const now = Date.now();

            if (!joinHistory.has(guildId)) {
                joinHistory.set(guildId, []);
            }

            const recentJoins = joinHistory.get(guildId)
                .filter(timestamp => now - timestamp < TIME_WINDOW);

            recentJoins.push(now);
            joinHistory.set(guildId, recentJoins);

            if (recentJoins.length >= JOIN_THRESHOLD) {

                const lastAlert = alertCooldown.get(guildId) || 0;

                if (now - lastAlert < ALERT_COOLDOWN) {
                    return;
                }

                alertCooldown.set(guildId, now);

                const report = [
                    `**Server:** ${member.guild.name}`,
                    `**Server ID:** ${guildId}`,
                    `**Recent Joins:** ${recentJoins.length}`,
                    `**Time Window:** 15 seconds`,
                    `**Threshold:** ${JOIN_THRESHOLD} members`,
                    `**Detection:** Suspicious joining burst`,
                    `**Action:** Security alert generated`,
                    `**Status:** Staff review recommended`
                ].join('\n');

                await sendLog(
                    client,
                    'antiRaid',
                    '⚠️ POTENTIAL RAID ACTIVITY',
                    report,
                    0xFF0000
                );

                await sendLog(
                    client,
                    'securityAlerts',
                    'ANTI-RAID SECURITY ALERT',
                    report,
                    0xFF0000
                );
            }

        } catch (error) {
            console.error('Anti-raid detection error:', error);
        }
    });
};
