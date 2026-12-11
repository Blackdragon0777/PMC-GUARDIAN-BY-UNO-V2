const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const { sendLog } = require('../logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Remove a member from the server.')
        .addUserOption(option =>
            option.setName('member')
                .setDescription('Member to kick')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for the kick')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

    async execute(interaction) {
        const member = interaction.options.getMember('member');
        const reason = interaction.options.getString('reason');

        if (!interaction.memberPermissions.has(PermissionFlagsBits.KickMembers)) {
            return interaction.reply({
                content: 'You do not have permission to use this command.',
                ephemeral: true
            });
        }

        if (!member) {
            return interaction.reply({
                content: 'Member not found.',
                ephemeral: true
            });
        }

        if (member.id === interaction.user.id) {
            return interaction.reply({
                content: 'You cannot kick yourself.',
                ephemeral: true
            });
        }

        if (member.id === interaction.guild.ownerId) {
            return interaction.reply({
                content: 'You cannot kick the server owner.',
                ephemeral: true
            });
        }

        if (!member.kickable) {
            return interaction.reply({
                content: 'I cannot kick this member. Check the bot role hierarchy and permissions.',
                ephemeral: true
            });
        }

        try {
            await member.kick(reason);

            await interaction.reply({
                content: `**${member.user.tag}** has been kicked.\n**Reason:** ${reason}`
            });

            await sendLog(
                interaction.client,
                'moderation',
                'MEMBER KICKED',
                `**Member:** ${member.user.tag}\n**User ID:** ${member.id}\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}`,
                0xFF0000
            );
        } catch (error) {
            console.error('Kick command error:', error);

            await interaction.reply({
                content: 'Failed to kick this member.',
                ephemeral: true
            });
        }
    }
};
