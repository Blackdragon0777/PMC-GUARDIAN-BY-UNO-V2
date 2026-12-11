const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} = require('discord.js');

const settings = require('../../config/settings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('security')
        .setDescription('View PMC Guardian security configuration.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor(0xDDAF53)
            .setTitle('PMC GUARDIAN BY UNO')
            .setDescription('Security Configuration Overview')
            .addFields(
                {
                    name: 'Security Modules',
                    value: [
                        `Member Monitoring: ACTIVE`,
                        `Alternative Account Assessment: ACTIVE`,
                        `Anti-Raid Detection: ${settings.security.antiRaid ? 'ENABLED' : 'DISABLED'}`,
                        `Anti-Flood Detection: ${settings.security.antiFlood ? 'ENABLED' : 'DISABLED'}`,
                        `Content Detection: ${settings.security.nsfwDetection ? 'ENABLED' : 'DISABLED'}`,
                        `Denylist Screening: ${settings.security.denylist ? 'ENABLED' : 'DISABLED'}`,
                        `Blacklist Monitoring: ACTIVE`,
                        `Message Logging: ACTIVE`
                    ].join('\n')
                },
                {
                    name: 'Bot Information',
                    value: [
                        `Bot: ${interaction.client.user.tag}`,
                        `Servers: ${interaction.client.guilds.cache.size}`,
                        `Version: ${settings.version}`
                    ].join('\n')
                }
            )
            .setFooter({
                text: 'PMC GUARDIAN BY UNO • Security Dashboard'
            })
            .setTimestamp();

        await interaction.reply({
            embeds: [embed],
            ephemeral: true
        });
    }
};
