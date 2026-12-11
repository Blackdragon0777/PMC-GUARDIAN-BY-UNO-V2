const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const { sendLog } = require('../logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Temporarily timeout a server member.')
        .addUserOption(option =>
            option.setName('member')
                .setDescription('Member to timeout')
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName('minutes')
                .setDescription('Timeout duration in minutes (1-40320)')
                .setMinValue(1)
                .setMaxValue(40320)
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for the timeout')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    async execute(interaction) {
        const member = interaction.options.getMember('member');
        const minutes = interaction.options.getInteger('minutes');
        const reason = interaction.options.getString('reason');

        if (!member) {
            return interaction.reply({
                content: 'Member not found.',
                ephemeral: true
            });
        }

        if (member.id === interaction.user.id) {
            return interaction.reply({
                content: 'You cannot timeout yourself.',
                ephemeral: true
            });
        }

        if (!member.moderatable) {
            return interaction.reply({
                content: 'I cannot timeout this member. Check role hierarchy and bot permissions.',
                ephemeral: true
            });
        }

        try {
            await member.timeout(minutes * 60 * 1000, reason);

            await interaction.reply({
                content: `Member **${member.user.tag}** has been timed out for **${minutes} minutes**.\n**Reason:** ${reason}`
            });

            await sendLog(
                interaction.client,
                'moderation',
                'MEMBER TIMED OUT',
                `**Member:** ${member.user.tag}\n**User ID:** ${member.id}\n**Moderator:** ${interaction.user.tag}\n**Duration:** ${minutes} minutes\n**Reason:** ${reason}`,
                0xFF0000
            );
        } catch (error) {
            console.error('Timeout command error:', error);

            await interaction.reply({
                content: 'Failed to timeout this member.',
                ephemeral: true
            });
        }
    }
};
