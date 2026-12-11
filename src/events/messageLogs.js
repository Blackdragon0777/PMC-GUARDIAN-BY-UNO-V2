const { Events, EmbedBuilder } = require('discord.js');
const { sendLog } = require('../logging/logger');

module.exports = (client) => {

    // Deleted message logging
    client.on(Events.MessageDelete, async (message) => {
        try {
            if (!message.guild || message.author?.bot) return;

            const report = [
                `**Author:** ${message.author?.tag || 'Unknown'}`,
                `**User ID:** ${message.author?.id || 'Unknown'}`,
                `**Channel:** <#${message.channel.id}>`,
                `**Message ID:** ${message.id}`,
                `**Content:** ${message.content || 'Unavailable or empty'}`,
                `**Status:** Message deleted`
            ].join('\n');

            await sendLog(
                client,
                'moderation',
                'MESSAGE DELETED',
                report,
                0xFF0000
            );
        } catch (error) {
            console.error('Message deletion logging error:', error);
        }
    });

    // Edited message logging
    client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
        try {
            if (!newMessage.guild || newMessage.author?.bot) return;
            if (oldMessage.content === newMessage.content) return;

            const report = [
                `**Author:** ${newMessage.author?.tag || 'Unknown'}`,
                `**User ID:** ${newMessage.author?.id || 'Unknown'}`,
                `**Channel:** <#${newMessage.channel.id}>`,
                `**Message ID:** ${newMessage.id}`,
                `**Previous Content:** ${oldMessage.content || 'Unavailable'}`,
                `**Updated Content:** ${newMessage.content || 'Unavailable'}`,
                `**Status:** Message edited`
            ].join('\n');

            await sendLog(
                client,
                'moderation',
                'MESSAGE EDITED',
                report,
                0xFFA500
            );
        } catch (error) {
            console.error('Message edit logging error:', error);
        }
    });
};
