const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const { sendLog } = require('../logging/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Remove a user from the server ban list.')
        .addStringOption(option =>
            option.setName('user_id')
                .setDescription('Discord user ID')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for the unban')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction) {
        const userId = interaction.options.getString('user_id');
        const reason = interaction.options.getString('reason');

        if (!interaction.memberPermissions.has(PermissionFlagsBits.BanMembers)) {
            return interaction.reply({
                content: 'You do not have permission to use this command.',
                ephemeral: true
            });
        }

        if (!/^\d{17,20}$/.test(userId)) {
            return interaction.reply({
                content: 'Please provide a valid Discord user ID.',
                ephemeral: true
            });
        }

        try {
            const ban = await interaction.guild.bans.fetch(userId).catch(() => null);

            if (!ban) {
                return interaction.reply({
                    content: 'This user is not currently banned.',
                    ephemeral: true
                });
            }

            await interaction.guild.members.unban(userId, reason);

            await interaction.reply({
                content: `**${ban.user.tag}** has been unbanned.\n**Reason:** ${reason}`
            });

            await sendLog(
                interaction.client,
                'moderation',
                'USER UNBANNED',
                `**User:** ${ban.user.tag}\n**User ID:** ${userId}\n**Moderator:** ${interaction.user.tag}\n**Reason:** ${reason}`,
                0x00FF00
            );

        } catch (error) {
            console.error('Unban command error:', error);

            await interaction.reply({
                content: 'Failed to unban this user. Check the bot permissions.',
                ephemeral: true
            });
        }
    }
};
