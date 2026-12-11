const { Events } = require('discord.js');
const { sendLog } = require('../logging/logger');

module.exports = (client) => {
    client.on(Events.GuildMemberRemove, async (member) => {
        try {
            const report = [
                `**Username:** ${member.user.tag}`,
                `**User ID:** ${member.id}`,
                `**Server:** ${member.guild.name}`,
                `**Account Created:** <t:${Math.floor(member.user.createdTimestamp / 1000)}:F>`,
                `**Left At:** <t:${Math.floor(Date.now() / 1000)}:F>`,
                `**Status:** Member Left`
            ].join('\n');

            await sendLog(
                client,
                'memberLeave',
                'MEMBER LEFT SERVER',
                report,
                0x808080
            );

        } catch (error) {
            console.error('Member leave monitoring error:', error);
        }
    });
};
