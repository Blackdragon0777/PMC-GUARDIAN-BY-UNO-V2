const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const {
    addToBlacklist,
    removeFromBlacklist,
    isBlacklisted
} = require('../security/blacklist');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist')
        .setDescription('Manage the PMC Guardian blacklist.')
        .addStringOption(option =>
            option.setName('action')
                .setDescription('Blacklist action')
                .setRequired(true)
                .addChoices(
                    { name: 'Add', value: 'add' },
                    { name: 'Remove', value: 'remove' },
                    { name: 'Check', value: 'check' }
                )
        )
        .addStringOption(option =>
            option.setName('user_id')
                .setDescription('Discord user ID')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for blacklisting')
                .setRequired(false)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const action = interaction.options.getString('action');
        const userId = interaction.options.getString('user_id');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (!/^\d{17,20}$/.test(userId)) {
            return interaction.reply({
                content: 'Please provide a valid Discord user ID.',
                ephemeral: true
            });
        }

        if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
            return interaction.reply({
                content: 'You do not have permission to use this command.',
                ephemeral: true
            });
        }

        try {
            if (action === 'add') {
                const result = await addToBlacklist(
                    interaction.client,
                    userId,
                    reason,
                    interaction.user.id
                );

                return interaction.reply({
                    content: result.message,
                    ephemeral: true
                });
            }

            if (action === 'remove') {
                const result = await removeFromBlacklist(
                    interaction.client,
                    userId,
                    interaction.user.id
                );

                return interaction.reply({
                    content: result.message,
                    ephemeral: true
                });
            }

            if (action === 'check') {
                const status = isBlacklisted(userId);

                return interaction.reply({
                    content: status
                        ? `User \`${userId}\` is on the blacklist.`
                        : `User \`${userId}\` is not on the blacklist.`,
                    ephemeral: true
                });
            }
        } catch (error) {
            console.error('Blacklist command error:', error);

            return interaction.reply({
                content: 'An error occurred while processing the blacklist.',
                ephemeral: true
            });
        }
    }
};
