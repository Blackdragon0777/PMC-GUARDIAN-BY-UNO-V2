const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const { sendLog } = require('../logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a member from the server.')
        .addUserOption(option =>
            option.setName('member')
                .setDescription('Member to ban')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for the ban')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction) {
        const user = interaction.options.getUser('member');
        const member = await interaction.guild.members.fetch(user.id).catch(() => null);
        const reason = interaction.options.getString('reason');

        if (!interaction.memberPermissions.has(PermissionFlagsBits.BanMembers)) {
            return interaction.reply({
                content: 'You do not have permission to use this command.',
                ephemeral: true
            });
        }

        if (user.id === interaction.user.id) {
            return interaction.reply({
                content: 'You cannot ban yourself.',
                ephemeral: true
            });
        }

        if (user.id === interaction.guild.ownerId) {
            return interaction.reply({
                content: 'You cannot ban the server owner.',
                ephemeral: true
            });
        }

        if (member && !member.bannable) {
            return interaction.reply({
                content: 'I cannot ban this member. Check the bot role hierarchy and permissions.',
                ephemeral: true
            });
        }

        try {
            await interaction.guild.members.ban(user.id, { reason });

            await interaction.reply({
                content: `**${user.tag}** has been banned.\n**Reason:** ${reason}`
            });

            await sendLog(
                interaction.client,
                'moderation',
                'MEMBER BANNED',
                `**User:** ${user.tag}\n**User ID:** ${user.id}\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}`,
                0xFF0000
            );
        } catch (error) {
            console.error('Ban command error:', error);

            await interaction.reply({
                content: 'Failed to ban this user.',
                ephemeral: true
            });
        }
    }
};
