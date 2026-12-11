const settings = require('../../config/settings.json');
const { EmbedBuilder } = require('discord.js');

async function sendLog(client, category, title, description, color = 0xDDAF53) {
    try {
        const channelId = settings.logging[category];

        if (!channelId) {
            console.error(`Missing channel configuration: ${category}`);
            return;
        }

        const channel = await client.channels.fetch(channelId);

        if (!channel || !channel.isTextBased()) {
            console.error(`Invalid logging channel: ${channelId}`);
            return;
        }

        const embed = new EmbedBuilder()
            .setColor(color)
            .setTitle(title)
            .setDescription(description)
            .setFooter({ text: 'PMC GUARDIAN BY UNO' })
            .setTimestamp();

        await channel.send({ embeds: [embed] });

    } catch (error) {
        console.error(`Logging error (${category}):`, error.message);
    }
}

module.exports = { sendLog };
