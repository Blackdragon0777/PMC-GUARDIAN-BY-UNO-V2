const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dataDirectory = path.join(__dirname, '../../data');
const casesPath = path.join(dataDirectory, 'cases.json');

if (!fs.existsSync(dataDirectory)) {
    fs.mkdirSync(dataDirectory, { recursive: true });
}

if (!fs.existsSync(casesPath)) {
    fs.writeFileSync(casesPath, '[]');
}

function loadCases() {
    try {
        const data = JSON.parse(
            fs.readFileSync(casesPath, 'utf8')
        );

        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('Case loading error:', error);
        return [];
    }
}

function saveCases(cases) {
    const temporaryPath = `${casesPath}.tmp`;

    fs.writeFileSync(
        temporaryPath,
        JSON.stringify(cases, null, 2)
    );

    fs.renameSync(temporaryPath, casesPath);
}

function createCase(data) {
    const cases = loadCases();

    const newCase = {
        caseId: `CASE-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        guildId: data.guildId,
        guildName: data.guildName,
        userId: data.userId,
        username: data.username,
        violation: data.violation,
        action: data.action,
        moderatorId: data.moderatorId || 'SYSTEM',
        evidence: data.evidence || [],
        duration: data.duration || null,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        timeline: [
            {
                event: 'CASE_CREATED',
                details: 'Moderation case created.',
                timestamp: new Date().toISOString()
            }
        ]
    };

    cases.push(newCase);
    saveCases(cases);

    return newCase;
}

function getCase(caseId) {
    return loadCases().find(
        entry => entry.caseId === caseId
    ) || null;
}

function getUserCases(userId, guildId) {
    return loadCases().filter(
        entry =>
            entry.userId === userId &&
            entry.guildId === guildId
    );
}

function addTimelineEvent(caseId, event, details) {
    const cases = loadCases();

    const entry = cases.find(
        item => item.caseId === caseId
    );

    if (!entry) return false;

    entry.timeline.push({
        event,
        details,
        timestamp: new Date().toISOString()
    });

    entry.updatedAt = new Date().toISOString();

    saveCases(cases);
    return true;
}

function updateCase(caseId, updates) {
    const cases = loadCases();

    const entry = cases.find(
        item => item.caseId === caseId
    );

    if (!entry) return false;

    const allowedFields = [
        'status',
        'evidence',
        'duration'
    ];

    for (const field of allowedFields) {
        if (Object.hasOwn(updates, field)) {
            entry[field] = updates[field];
        }
    }

    entry.updatedAt = new Date().toISOString();

    saveCases(cases);
    return true;
}

module.exports = {
    createCase,
    getCase,
    getUserCases,
    addTimelineEvent,
    updateCase,
    loadCases
};
