const fs = require('fs');
const path = require('path');
const { sendLog } = require('../logging/logger');

const blacklistPath = path.join(__dirname, '../../config/blacklist.json');

function loadBlacklist() {
    try {
        if (!fs.existsSync(blacklistPath)) {
            fs.writeFileSync(blacklistPath, JSON.stringify([], null, 2));
        }

        return JSON.parse(fs.readFileSync(blacklistPath, 'utf8'));
    } catch (error) {
        console.error('Blacklist loading error:', error);
        return [];
    }
}

function saveBlacklist(data) {
    fs.writeFileSync(blacklistPath, JSON.stringify(data, null, 2));
}

async function addToBlacklist(client, userId, reason, moderatorId) {
    const blacklist = loadBlacklist();

    if (blacklist.some(entry => entry.userId === userId)) {
        return { success: false, message: 'User is already blacklisted.' };
    }

    const entry = {
        userId,
        reason,
        moderatorId,
        addedAt: new Date().toISOString()
    };

    blacklist.push(entry);
    saveBlacklist(blacklist);

    await sendLog(
        client,
        'blacklist',
        'USER ADDED TO BLACKLIST',
        `**User ID:** ${userId}\n**Reason:** ${reason}\n**Moderator:** <@${moderatorId}>`,
        0xFF0000
    );

    return { success: true, message: 'User added to blacklist.' };
}

async function removeFromBlacklist(client, userId, moderatorId) {
    const blacklist = loadBlacklist();
    const updated = blacklist.filter(entry => entry.userId !== userId);

    if (updated.length === blacklist.length) {
        return { success: false, message: 'User is not blacklisted.' };
    }

    saveBlacklist(updated);

    await sendLog(
        client,
        'blacklist',
        'USER REMOVED FROM BLACKLIST',
        `**User ID:** ${userId}\n**Moderator:** <@${moderatorId}>`,
        0x00FF00
    );

    return { success: true, message: 'User removed from blacklist.' };
}

function isBlacklisted(userId) {
    return loadBlacklist().some(entry => entry.userId === userId);
}

module.exports = {
    addToBlacklist,
    removeFromBlacklist,
    isBlacklisted,
    loadBlacklist
};
