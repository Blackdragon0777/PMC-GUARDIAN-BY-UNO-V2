const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} = require('discord.js');

const {
    getCase,
    getUserCases
} = require('../cases/caseStore');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('case')
        .setDescription('View moderation cases and history.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)

        .addSubcommand(subcommand =>
            subcommand
                .setName('view')
                .setDescription('View a specific moderation case.')
                .addStringOption(option =>
                    option
                        .setName('case_id')
                        .setDescription('The moderation case ID.')
                        .setRequired(true)
                )
        )

        .addSubcommand(subcommand =>
            subcommand
                .setName('history')
                .setDescription('View a member moderation history.')
                .addUserOption(option =>
                    option
                        .setName('member')
                        .setDescription('Member whose history you want to view.')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'view') {
            const caseId = interaction.options.getString('case_id');
            const moderationCase = getCase(caseId);

            if (!moderationCase ||
                moderationCase.guildId !== interaction.guild.id) {
                return interaction.reply({
                    content: 'Moderation case not found.',
                    ephemeral: true
                });
            }

            const embed = new EmbedBuilder()
                .setColor(0xDDAF53)
                .setTitle('MODERATION CASE')
                .addFields(
                    { name: 'Case ID', value: moderationCase.caseId },
                    { name: 'Member', value: moderationCase.username, inline: true },
                    { name: 'User ID', value: moderationCase.userId, inline: true },
                    { name: 'Action', value: moderationCase.action, inline: true },
                    { name: 'Reason', value: moderationCase.violation },
                    { name: 'Moderator ID', value: moderationCase.moderatorId },
                    { name: 'Status', value: moderationCase.status },
                    {
                        name: 'Date Created',
                        value: `<t:${Math.floor(new Date(moderationCase.createdAt).getTime() / 1000)}:F>`
                    }
                )
                .setFooter({ text: 'PMC GUARDIAN BY UNO' })
                .setTimestamp();

            return interaction.reply({
                embeds: [embed],
                ephemeral: true
            });
        }

        if (subcommand === 'history') {
            const member = interaction.options.getUser('member');

            const cases = getUserCases(
                member.id,
                interaction.guild.id
            );

            if (cases.length === 0) {
                return interaction.reply({
                    content: `No moderation history found for ${member.tag}.`,
                    ephemeral: true
                });
            }

            const description = cases
                .slice(-10)
                .reverse()
                .map(entry =>
                    `**${entry.caseId}**\n` +
                    `Action: ${entry.action}\n` +
                    `Reason: ${entry.violation}\n` +
                    `Status: ${entry.status}`
                )
                .join('\n\n');

            const embed = new EmbedBuilder()
                .setColor(0xDDAF53)
                .setTitle(`MODERATION HISTORY: ${member.tag}`)
                .setDescription(description)
                .setFooter({
                    text: `Total Cases: ${cases.length} | PMC GUARDIAN BY UNO`
                })
                .setTimestamp();

            return interaction.reply({
                embeds: [embed],
                ephemeral: true
            });
        }
    }
}; 
