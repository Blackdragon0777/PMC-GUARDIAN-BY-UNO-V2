require('dotenv').config();

const fs = require('fs');
const path = require('path');

const {
    REST,
    Routes
} = require('discord.js');

const commands = [];

const commandsPath = path.join(__dirname, 'commands');

const commandFiles = fs.readdirSync(commandsPath)
    .filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const command = require(path.join(commandsPath, file));

    if (command.data && command.execute) {
        commands.push(command.data.toJSON());
        console.log(`Prepared: /${command.data.name}`);
    }
}

if (!process.env.DISCORD_TOKEN ||
    !process.env.CLIENT_ID ||
    !process.env.GUILD_ID) {
    console.error('Missing required environment variables.');
    process.exit(1);
}

const rest = new REST({ version: '10' })
    .setToken(process.env.DISCORD_TOKEN);

async function deployCommands() {
    try {
        console.log('Registering PMC GUARDIAN commands...');

        await rest.put(
            Routes.applicationGuildCommands(
                process.env.CLIENT_ID,
                process.env.GUILD_ID
            ),
            { body: commands }
        );

        console.log('================================');
        console.log('COMMAND REGISTRATION SUCCESSFUL');
        console.log(`Registered: ${commands.length} commands`);
        console.log('================================');

    } catch (error) {
        console.error('Command registration failed:', error);
        process.exitCode = 1;
    }
}

deployCommands();
