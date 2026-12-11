function analyzeAccount(member) {
    const user = member.user;

    const accountAgeDays = Math.floor(
        (Date.now() - user.createdTimestamp) /
        (1000 * 60 * 60 * 24)
    );

    let riskScore = 0;
    const indicators = [];

    // Account age assessment
    if (accountAgeDays < 3) {
        riskScore += 50;
        indicators.push('Extremely new Discord account');
    } else if (accountAgeDays < 7) {
        riskScore += 35;
        indicators.push('Very new Discord account');
    } else if (accountAgeDays < 30) {
        riskScore += 20;
        indicators.push('Recently created Discord account');
    }

    // Default avatar indicator
    if (!user.avatar) {
        riskScore += 5;
        indicators.push('Using default Discord avatar');
    }

    // Risk score limit
    riskScore = Math.min(riskScore, 100);

    let riskLevel = 'LOW';

    if (riskScore >= 50) {
        riskLevel = 'HIGH';
    } else if (riskScore >= 25) {
        riskLevel = 'MEDIUM';
    }

    return {
        userId: user.id,
        username: user.tag,
        accountAgeDays,
        riskScore,
        riskLevel,
        indicators,
        requiresReview: riskScore >= 25
    };
}

module.exports = { analyzeAccount };
