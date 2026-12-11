const fs = require('fs');
const path = require('path');
const { Collection } = require('discord.js');

module.exports = (client) => {
    client.commands = new Collection();

    const commandsPath = path.join(__dirname, '../commands');

    const commandFiles = fs.readdirSync(commandsPath)
        .filter(file => file.endsWith('.js'));

    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);
        const command = require(filePath);

        if (!command.data || !command.execute) {
            console.error(`Invalid command file: ${file}`);
            continue;
        }

        client.commands.set(command.data.name, command);

        console.log(`Loaded command: /${command.data.name}`);
    }

    console.log(`Total commands loaded: ${client.commands.size}`);
};
