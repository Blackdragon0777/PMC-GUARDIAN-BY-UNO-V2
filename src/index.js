require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Events
} = require('discord.js');

// Event modules
const memberJoin = require('./events/memberJoin');
const memberLeave = require('./events/memberLeave');
const messageLogs = require('./events/messageLogs');
const interactionCreate = require('./events/interactionCreate');

// Security modules
const antiRaid = require('./security/antiRaid');
const antiFlood = require('./security/antiFlood');
const nsfwDetection = require('./security/nsfwDetection');

// Command handler
const commandHandler = require('./handlers/commandHandler');
const { startOAuthServer } = require('./oauth/server');

// Initialize bot
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// Load commands
commandHandler(client);

// Activate event modules
memberJoin(client);
memberLeave(client);
messageLogs(client);
interactionCreate(client);

// Activate security modules
antiRaid(client);
antiFlood(client);
nsfwDetection(client);

// Bot startup
client.once(Events.ClientReady, (bot) => {
    console.log('================================');
    console.log('PMC GUARDIAN BY UNO');
    console.log('================================');
    console.log(`Bot: ${bot.user.tag}`);
    console.log(`Bot ID: ${bot.user.id}`);
    console.log(`Servers: ${bot.guilds.cache.size}`);
    console.log('Status: ONLINE');
    console.log('================================');
    console.log('Member Monitoring: ACTIVE');
    console.log('Alternative Detection: ACTIVE');
    console.log('Anti-Raid Protection: ACTIVE');
    console.log('Anti-Flood Protection: ACTIVE');
    console.log('Content Moderation: ACTIVE');
    console.log('Blacklist Monitoring: ACTIVE');
    console.log('Message Logging: ACTIVE');
    console.log('Moderation Commands: LOADED');
    console.log('================================');

    client.user.setActivity('PMC Server Security', {
        type: 3
    });
});

// Error handling
client.on(Events.Error, (error) => {
    console.error('Discord Error:', error);
});

// Token validation
if (!process.env.DISCORD_TOKEN) {
    console.error('DISCORD_TOKEN is missing!');
    process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);// Connect bot
client.login(process.env.DISCORD_TOKEN);
startOAuthServer(client);
