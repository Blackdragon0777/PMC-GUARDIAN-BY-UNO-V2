const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { URL } = require('node:url');

const store = require('../security/denylistStore');
const { screenMember } = require('../security/screening');
const { sendLog } = require('../logging/logger');

const pendingStates = new Map();
const startAttempts = new Map();

const WINDOW_MS = 10 * 60 * 1000;
let tokenExchangeBlockedUntil = 0;

// Discord rate-limit error
class DiscordRateLimitError extends Error {
  constructor(retryAfterMs) {
    super('Discord OAuth token endpoint rate limited the request');
    this.name = 'DiscordRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

// HTML response template
function html(title, body, status = 200) {
  return {
    status,
    body: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
body {
  margin: 0;
  background: #0b0a08;
  color: #eee;
  font: 16px Arial, sans-serif;
  display: grid;
  min-height: 100vh;
  place-items: center;
}
.card {
  max-width: 620px;
  margin: 24px;
  padding: 30px;
  border: 1px solid #9b7839;
  border-radius: 14px;
  background: #15130f;
}
h1 {
  color: #ddaf53;
}
p {
  line-height: 1.6;
}
.muted {
  color: #bbb;
}
</style>
</head>
<body>
<main class="card">
<h1>${title}</h1>
${body}
<p class="muted">PMC GUARDIAN BY UNO</p>
</main>
</body>
</html>`
  };
}

// Send HTML response
function send(res, page) {
  res.writeHead(page.status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
  });

  res.end(page.body);
}

// Dashboard asset handler
async function serveDashboardAsset(res, pathname) {
  const assets = {
    '/': ['index.html', 'text/html; charset=utf-8'],
    '/index.html': ['index.html', 'text/html; charset=utf-8'],
    '/style.css': ['style.css', 'text/css; charset=utf-8'],
    '/app.js': ['app.js', 'application/javascript; charset=utf-8']
  };

  const asset = assets[pathname];

  if (!asset) {
    return false;
  }

  try {
    const filePath = path.join(
      __dirname,
      '../../public',
      asset[0]
    );

    const content = await fs.readFile(filePath);

    res.writeHead(200, {
      'Content-Type': asset[1],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'"
    });

    res.end(content);
    return true;

  } catch (error) {
    console.error(
      '[Dashboard] Asset loading failed:',
      error.message
    );

    res.writeHead(500, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    });

    res.end('Dashboard unavailable');
    return true;
  }
}

// OAuth configuration check
function configReady() {
  const redirect = process.env.OAUTH_REDIRECT_URI || '';
  const base = process.env.PUBLIC_BASE_URL || '';

  return Boolean(
    process.env.CLIENT_ID &&
    process.env.OAUTH_CLIENT_SECRET &&
    redirect.startsWith('https://') &&
    base.startsWith('https://') &&
    (process.env.OAUTH_STATE_SECRET || '').length >= 32 &&
    process.env.GUILD_ID
  );
}

// Exchange Discord OAuth authorization code
async function exchangeCode(code) {
  const now = Date.now();

  if (now < tokenExchangeBlockedUntil) {
    throw new DiscordRateLimitError(
      tokenExchangeBlockedUntil - now
    );
  }

  const body = new URLSearchParams({
    client_id: process.env.CLIENT_ID,
    client_secret: process.env.OAUTH_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: process.env.OAUTH_REDIRECT_URI
  });

  const response = await fetch(
    'https://discord.com/api/v10/oauth2/token',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body,
      signal: AbortSignal.timeout(15000)
    }
  );

  if (response.status === 429) {
    let retryAfterSeconds = Number(
      response.headers.get('retry-after') ||
      response.headers.get('x-ratelimit-reset-after') ||
      60
    );

    try {
      const errorBody = await response.json();

      if (Number.isFinite(Number(errorBody.retry_after))) {
        retryAfterSeconds = Number(errorBody.retry_after);
      }
    } catch {
      // Use header fallback.
    }

    retryAfterSeconds = Math.max(
      1,
      Math.min(retryAfterSeconds, 3600)
    );

    const retryAfterMs = Math.ceil(
      retryAfterSeconds * 1000
    );

    tokenExchangeBlockedUntil = Date.now() + retryAfterMs;

    throw new DiscordRateLimitError(retryAfterMs);
  }

  if (!response.ok) {
    throw new Error(
      `OAuth token exchange failed (${response.status})`
    );
  }

  return response.json();
}

// Discord API request
async function discordGet(apiPath, accessToken) {
  const response = await fetch(
    `https://discord.com/api/v10${apiPath}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      signal: AbortSignal.timeout(15000)
    }
  );

  if (!response.ok) {
    throw new Error(
      `Discord API request failed (${response.status})`
    );
  }

  return response.json();
}

const {
  createDashboardAuth
} = require('./dashboardAuth');

// Start web server
function startOAuthServer(client) {
  const dashboardAuth = createDashboardAuth(client);
  if (!process.env.PUBLIC_BASE_URL) {
    console.warn(
      '[OAuth] PUBLIC_BASE_URL not set; web server disabled.'
    );

    return null;
  }

  const server = http.createServer(async (req, res) => {
    let url;

    try {
      url = new URL(
        req.url,
        process.env.PUBLIC_BASE_URL
      );
    } catch {
      return send(
        res,
        html('Bad request', '<p>Invalid request.</p>', 400)
      );
    }

    if (req.method !== 'GET') {
      return send(
        res,
        html(
          'Method not allowed',
          '<p>This endpoint only accepts GET requests.</p>',
          405
        )
      );
    }

    // Health endpoint
    if (url.pathname === '/health') {
      return send(
        res,
        html(
          'GUARDIAN online',
          '<p>PMC GUARDIAN web service is running.</p>'
        )
      );
    }

    // Dashboard authentication routes
    const dashboardHandled = await dashboardAuth.handleRoute(
      req,
      res,
      url
    );

    if (dashboardHandled !== false) {
      return;
    }

    // Protect dashboard homepage and assets
    if (
      url.pathname === '/' ||
      url.pathname === '/index.html' ||
      url.pathname === '/style.css' ||
      url.pathname === '/app.js'
    ) {
      if (!(await dashboardAuth.isAuthenticated(req))) {
  res.writeHead(302, {
          Location: '/dashboard/login',
          'Cache-Control': 'no-store'
        });

        return res.end();
      }
    }

    // Dashboard homepage and assets
    if (await serveDashboardAsset(res, url.pathname)) {
      return;
    }

    // Start Discord OAuth
    if (url.pathname === '/auth/discord') {
      const ip = req.socket.remoteAddress || 'unknown';
      const now = Date.now();

      const attempts = (
        startAttempts.get(ip) || []
      ).filter(t => now - t < 60000);

      if (attempts.length >= 10) {
        return send(
          res,
          html(
            'Please wait',
            '<p>Too many verification attempts. Please try again in one minute.</p>',
            429
          )
        );
      }

      attempts.push(now);
      startAttempts.set(ip, attempts);

      if (!configReady()) {
        return send(
          res,
          html(
            'Setup required',
            '<p>The administrator has not completed OAuth2 configuration yet.</p>',
            503
          )
        );
      }

      for (const [key, value] of pendingStates) {
        if (Date.now() - value.createdAt > WINDOW_MS) {
          pendingStates.delete(key);
        }
      }

      const state = crypto.randomBytes(32).toString('hex');

      pendingStates.set(state, {
        createdAt: Date.now(),
        guildId: process.env.GUILD_ID
      });

      const params = new URLSearchParams({
        client_id: process.env.CLIENT_ID,
        redirect_uri: process.env.OAUTH_REDIRECT_URI,
        response_type: 'code',
        scope: 'identify guilds',
        state,
        prompt: 'consent'
      });

      res.writeHead(302, {
        Location:
          `https://discord.com/oauth2/authorize?${params.toString()}`,
        'Cache-Control': 'no-store'
      });

      return res.end();
    }

    // Discord OAuth callback
    if (url.pathname === '/auth/discord/callback') {
      const state = url.searchParams.get('state');
      const pending = state && pendingStates.get(state);

      if (state) {
        pendingStates.delete(state);
      }

      if (
        !pending ||
        Date.now() - pending.createdAt > WINDOW_MS
      ) {
        return send(
          res,
          html(
            'Verification expired',
            '<p>Please request a new verification link from PMC GUARDIAN.</p>',
            400
          )
        );
      }

      if (url.searchParams.get('error')) {
        return send(
          res,
          html(
            'Authorization not completed',
            '<p>You did not authorize the requested access. Your screening status remains UNVERIFIED.</p>'
          )
        );
      }

      const code = url.searchParams.get('code');

      if (!code) {
        return send(
          res,
          html(
            'Verification failed',
            '<p>Discord did not return an authorization code. Please try again.</p>',
            400
          )
        );
      }

      try {
        const token = await exchangeCode(code);

        try {
          const grantedScopes = String(
            token.scope || ''
          ).split(/\s+/);

          if (
            !grantedScopes.includes('identify') ||
            !grantedScopes.includes('guilds')
          ) {
            throw new Error(
              'Required OAuth2 scopes were not granted'
            );
          }

          const user = await discordGet(
            '/users/@me',
            token.access_token
          );

          const guilds = await discordGet(
            '/users/@me/guilds',
            token.access_token
          );

          const guildIds = Array.isArray(guilds)
            ? guilds.map(g => String(g.id))
            : [];

          const targetGuild = await client.guilds.fetch(
            pending.guildId
          );

          const member = await targetGuild.members
            .fetch(user.id)
            .catch(() => null);

          if (!member) {
            await sendLog(
              client,
              'securityAlerts',
              'OAUTH VERIFICATION COMPLETED — NOT A SERVER MEMBER',
              `Discord account: ${user.username} (${user.id})\nThe account authorized the check but is not currently a member of the configured PMC server. No role changes were made.`
            );

            return send(
              res,
              html(
                'Authorization completed',
                '<p>Your Discord authorization was received, but this account is not currently a member of the PMC server being screened. No server action was taken.</p>'
              )
            );
          }

          const result = await screenMember(member, {
            authorizedGuildIds: guildIds
          });

          const matches = result.confirmed.filter(
            x => x.source === 'discord_guild'
          );

          await store.review({
            guildId: pending.guildId,
            userId: user.id,
            decision: matches.length
              ? 'MATCH_REQUIRES_STAFF_REVIEW'
              : 'NO_DISCORD_GUILD_MATCH',
            source: 'discord_oauth',
            matchedEntryIds: matches.map(x => x.id),
            checkedAt: new Date().toISOString()
          });

          await sendLog(
            client,
            'securityAlerts',
            'DISCORD OAUTH SCREENING COMPLETED',
            `Member: <@${user.id}>\nAuthorized guild IDs checked: ${guildIds.length}\nDenylist matches: ${matches.length}\nResult: ${
              matches.length
                ? 'CONFIRMED MATCH — staff review required'
                : 'No matching denylisted community found'
            }\nThe full server list was not stored.`,
            matches.length ? 0xFF0000 : 0x00AA66
          );

          return send(
            res,
            html(
              matches.length
                ? 'Review required'
                : 'Verification complete',
              matches.length
                ? '<p>A denylist match was found. GUARDIAN has notified PMC staff for review. This result is not a final determination of wrongdoing.</p>'
                : '<p>Your authorized server-membership check is complete. No matching denylisted Discord community was found.</p>'
            )
          );

        } finally {
          // Never persist the temporary OAuth access token.
          token.access_token = null;
        }

      } catch (error) {
        if (error instanceof DiscordRateLimitError) {
          const waitSeconds = Math.ceil(
            error.retryAfterMs / 1000
          );

          console.warn(
            `[OAuth] Discord rate limit reached. New token exchanges paused for ${waitSeconds} seconds.`
          );

          return send(
            res,
            html(
              'Discord temporarily unavailable',
              `<p>Discord has temporarily limited verification requests.</p>
               <p>Please wait approximately ${waitSeconds} seconds before starting a new verification.</p>
               <p>Your status remains UNVERIFIED. No screening result was recorded.</p>`,
              429
            )
          );
        }

        console.error(
          '[OAuth] Verification failed:',
          error.message
        );

        return send(
          res,
          html(
            'Verification unavailable',
            '<p>Discord verification could not be completed. Your status remains UNVERIFIED. Please try again later or contact PMC staff.</p>',
            502
          )
        );
      }
    }

    // Unknown route
    return send(
      res,
      html(
        'Not found',
        '<p>This PMC GUARDIAN page does not exist.</p>',
        404
      )
    );
  });

  const port = Number(
    process.env.PORT || process.env.WEB_PORT || 3000
  );

  server.listen(port, '0.0.0.0', () => {
    console.log(
      `[GUARDIAN] Web server listening on port ${port}`
    );

    console.log('[GUARDIAN] Dashboard routes enabled');
    console.log('[GUARDIAN] Discord OAuth routes enabled');
  });

  return server;
}

module.exports = { startOAuthServer };
