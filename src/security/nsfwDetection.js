const { Events } = require('discord.js');
const { sendLog } = require('../logging/logger');

const FLAGGED_WORDS = [
    'explicit example',
    'adult content example'
];

module.exports = (client) => {
    client.on(Events.MessageCreate, async (message) => {
        if (!message.guild || message.author.bot) return;

        const content = message.content.toLowerCase();

        const matched = FLAGGED_WORDS.some(word =>
            content.includes(word)
        );

        const hasAttachment = message.attachments.size > 0;

        if (!matched && !hasAttachment) return;

        const report = [
            `**Member:** ${message.author.tag}`,
            `**User ID:** ${message.author.id}`,
            `**Channel:** <#${message.channel.id}>`,
            `**Detection:** Potentially inappropriate content`,
            `**Attachment Present:** ${hasAttachment ? 'Yes' : 'No'}`,
            `**Action:** Flagged for staff review`,
            `**Status:** Pending human review`
        ].join('\n');

        await sendLog(
            client,
            'nsfwDetection',
            'CONTENT REVIEW ALERT',
            report,
            0xFF0000
        );
    });
};
