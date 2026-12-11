const { Events } = require('discord.js');
const { sendLog } = require('../logging/logger');

const messageHistory = new Map();
const FLOOD_LIMIT = 6;
const TIME_WINDOW = 5000;

module.exports = (client) => {
    client.on(Events.MessageCreate, async (message) => {
        if (!message.guild || message.author.bot) return;

        const key = `${message.guild.id}-${message.author.id}`;
        const now = Date.now();

        const recentMessages = (messageHistory.get(key) || [])
            .filter(timestamp => now - timestamp < TIME_WINDOW);

        recentMessages.push(now);
        messageHistory.set(key, recentMessages);

        if (recentMessages.length >= FLOOD_LIMIT) {
            messageHistory.set(key, []);

            const report = [
                `**Member:** ${message.author.tag}`,
                `**User ID:** ${message.author.id}`,
                `**Server:** ${message.guild.name}`,
                `**Messages:** ${FLOOD_LIMIT} within 5 seconds`,
                `**Action:** Flagged for staff review`,
                `**Status:** Potential flooding detected`
            ].join('\n');

            await sendLog(
                client,
                'antiFlood',
                'POTENTIAL MESSAGE FLOOD',
                report,
                0xFFA500
            );
        }
    });
};
