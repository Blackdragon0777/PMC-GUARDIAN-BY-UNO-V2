const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { sendLog } = require('../logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Issue a warning to a server member.')
        .addUserOption(option =>
            option.setName('member')
                .setDescription('Member to warn')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for the warning')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    async execute(interaction) {
        const member = interaction.options.getMember('member');
        const reason = interaction.options.getString('reason');

        if (!member) {
            return interaction.reply({
                content: 'Member not found in this server.',
                ephemeral: true
            });
        }

        if (member.id === interaction.user.id) {
            return interaction.reply({
                content: 'You cannot warn yourself.',
                ephemeral: true
            });
        }

        if (member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: 'You cannot warn an administrator.',
                ephemeral: true
            });
        }

        await interaction.reply({
            content: `⚠️ **${member.user.tag}** has received a warning.\n**Reason:** ${reason}`,
            ephemeral: false
        });

        await sendLog(
            interaction.client,
            'moderation',
            'MEMBER WARNED',
            `**Member:** ${member.user.tag}\n**User ID:** ${member.id}\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}`,
            0xFFA500
        );
    }
};
