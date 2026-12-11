const crypto = require('node:crypto');

const pendingStates = new Map();
const sessions = new Map();

const SESSION_DURATION = 8 * 60 * 60 * 1000;
const STATE_DURATION = 10 * 60 * 1000;

function getCookie(req, name) {
    const cookies = req.headers.cookie || '';

    const item = cookies.split(';').find(
        value => value.trim().startsWith(name + '=')
    );

    return item
        ? item.trim().substring(name.length + 1)
        : null;
}

function cleanSessions() {
    const now = Date.now();

    for (const [id, session] of sessions) {
        if (session.expiresAt <= now) {
            sessions.delete(id);
        }
    }

    for (const [state, data] of pendingStates) {
        if (data.expiresAt <= now) {
            pendingStates.delete(state);
        }
    }
}

// Live dashboard authorization
async function isAuthenticated(req, client) {
    cleanSessions();

    const sessionId = getCookie(req, 'guardian_session');

    if (!sessionId) return false;

    const session = sessions.get(sessionId);

    if (!session || session.expiresAt <= Date.now()) {
        sessions.delete(sessionId);
        return false;
    }

    try {
        const guildId = process.env.GUILD_ID;

        if (!guildId) return false;

        const guild =
            client.guilds.cache.get(guildId) ||
            await client.guilds.fetch(guildId);

        const member = await guild.members.fetch({
            user: session.userId,
            force: true
        }).catch(() => null);

        if (!member) {
            sessions.delete(sessionId);
            return false;
        }

        const isOwner =
            session.userId === process.env.OWNER_DISCORD_ID;

        const allowedRoles = (
            process.env.DASHBOARD_STAFF_ROLE_IDS || ''
        )
            .split(',')
            .map(role => role.trim())
            .filter(Boolean);

        const isStaff = member.roles.cache.some(
            role => allowedRoles.includes(role.id)
        );

        if (!isOwner && !isStaff) {
            sessions.delete(sessionId);
            return false;
        }

        session.access = isOwner ? 'OWNER' : 'STAFF';

        return true;

    } catch (error) {
        console.error(
            '[Dashboard Access Check]',
            error.message
        );

        // Fail closed if Discord cannot verify access.
        return false;
    }
}

function sendPage(res, title, message, status = 200) {
    res.writeHead(status, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
            "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
    });

    res.end(`<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
body {
    background: #0b0a08;
    color: white;
    font-family: Arial, sans-serif;
    display: grid;
    place-items: center;
    min-height: 100vh;
}
main {
    background: #15130f;
    border: 1px solid #ddaf53;
    border-radius: 12px;
    padding: 30px;
    max-width: 450px;
}
h1 {
    color: #ddaf53;
}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${message}</p>
</main>
</body>
</html>`);
}

async function exchangeDashboardCode(code) {
    const response = await fetch(
        'https://discord.com/api/v10/oauth2/token',
        {
            method: 'POST',
            headers: {
                'Content-Type':
                    'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                client_id: process.env.CLIENT_ID,
                client_secret: process.env.OAUTH_CLIENT_SECRET,
                grant_type: 'authorization_code',
                code,
                redirect_uri: process.env.DASHBOARD_REDIRECT_URI
            }),
            signal: AbortSignal.timeout(15000)
        }
    );

    if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));

    console.error(
        '[Dashboard Auth] Discord token exchange rejected:',
        {
            status: response.status,
            retryAfter: response.headers.get('retry-after'),
            rateLimitScope: response.headers.get('x-ratelimit-scope'),
            rateLimitBucket: response.headers.get('x-ratelimit-bucket'),
            error: errorBody.error,
            message: errorBody.message
        }
    );

    throw new Error('Discord token exchange failed');
}
    return response.json();
}

function createDashboardAuth(client) {

    async function handleRoute(req, res, url) {

        // Dashboard login
        if (
            req.method === 'GET' &&
            url.pathname === '/dashboard/login'
        ) {
            const required = [
                'CLIENT_ID',
                'OAUTH_CLIENT_SECRET',
                'DASHBOARD_REDIRECT_URI',
                'GUILD_ID',
                'OWNER_DISCORD_ID'
            ];

            const missing = required.filter(
    key => !process.env[key]?.trim()
);

if (missing.length > 0) {
    console.warn(
        '[Dashboard Auth] Missing environment variables:',
        missing.join(', ')
    );
    return sendPage(
                    res,
                    'Setup required',
                    'Dashboard authentication is not configured.',
                    503
                );
            }

            cleanSessions();

            const state = crypto.randomBytes(32).toString('hex');

            pendingStates.set(state, {
                expiresAt: Date.now() + STATE_DURATION
            });

            const params = new URLSearchParams({
                client_id: process.env.CLIENT_ID,
                redirect_uri: process.env.DASHBOARD_REDIRECT_URI,
                response_type: 'code',
                scope: 'identify',
                state
            });

            res.writeHead(302, {
                Location:
                    `https://discord.com/oauth2/authorize?${params}`,
                'Set-Cookie':
                    `guardian_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/auth/dashboard/callback; Max-Age=600`,
                'Cache-Control': 'no-store'
            });

            return res.end();
        }

        // Dashboard OAuth callback
        if (
            req.method === 'GET' &&
            url.pathname === '/auth/dashboard/callback'
        ) {
            const state = url.searchParams.get('state');

            const browserState = getCookie(
                req,
                'guardian_oauth_state'
            );

            const pending = state && pendingStates.get(state);

            if (state) {
                pendingStates.delete(state);
            }

            res.setHeader(
                'Set-Cookie',
                'guardian_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth/dashboard/callback; Max-Age=0'
            );

            if (
                !state ||
                !browserState ||
                state !== browserState ||
                !pending ||
                pending.expiresAt <= Date.now()
            ) {
                return sendPage(
                    res,
                    'Login expired',
                    'Please start the login process again.',
                    400
                );
            }

            if (url.searchParams.has('error')) {
                return sendPage(
                    res,
                    'Login cancelled',
                    'Discord authorization was not completed.',
                    400
                );
            }

            const code = url.searchParams.get('code');

            if (!code) {
                return sendPage(
                    res,
                    'Login failed',
                    'Discord did not provide an authorization code.',
                    400
                );
            }

            let token;

            try {
                token = await exchangeDashboardCode(code);

                const response = await fetch(
                    'https://discord.com/api/v10/users/@me',
                    {
                        headers: {
                            Authorization:
                                `Bearer ${token.access_token}`
                        },
                        signal: AbortSignal.timeout(15000)
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        'Discord identity lookup failed'
                    );
                }

                const user = await response.json();

                const guild = await client.guilds.fetch(
                    process.env.GUILD_ID
                );

                const member = await guild.members.fetch(user.id)
                    .catch(() => null);

                if (!member) {
                    return sendPage(
                        res,
                        'Access denied',
                        'You are not a member of the PMC server.',
                        403
                    );
                }

                const isOwner =
                    user.id === process.env.OWNER_DISCORD_ID;

                const allowedRoles = (
                    process.env.DASHBOARD_STAFF_ROLE_IDS || ''
                )
                    .split(',')
                    .map(role => role.trim())
                    .filter(Boolean);

                const isStaff = member.roles.cache.some(
                    role => allowedRoles.includes(role.id)
                );

                if (!isOwner && !isStaff) {
                    return sendPage(
                        res,
                        'Access denied',
                        'Your Discord account is not authorized to access this dashboard.',
                        403
                    );
                }

                // Create a new session
                const sessionId =
                    crypto.randomBytes(32).toString('hex');

                sessions.set(sessionId, {
                    userId: user.id,
                    access: isOwner ? 'OWNER' : 'STAFF',
                    expiresAt: Date.now() + SESSION_DURATION
                });

                res.writeHead(302, {
                    Location: '/',
                    'Set-Cookie':
                        `guardian_session=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`,
                    'Cache-Control': 'no-store'
                });

                return res.end();

            } catch (error) {
                console.error(
                    '[Dashboard Auth]',
                    error.message
                );

                return sendPage(
                    res,
                    'Login unavailable',
                    'Discord authentication could not be completed.',
                    502
                );

            } finally {
                if (token) {
                    token.access_token = null;
                }
            }
        }

        // Dashboard logout
        if (
            req.method === 'GET' &&
            url.pathname === '/dashboard/logout'
        ) {
            const sessionId = getCookie(
                req,
                'guardian_session'
            );

            if (sessionId) {
                sessions.delete(sessionId);
            }

            res.writeHead(302, {
                Location: '/dashboard/login',
                'Set-Cookie':
                    'guardian_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0',
                'Cache-Control': 'no-store'
            });

            return res.end();
        }

        return false;
    }

    return {
        handleRoute,
        isAuthenticated: (req) => isAuthenticated(req, client)
    };
}

module.exports = {
    createDashboardAuth
};
