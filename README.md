# PMC | GUARDIAN BY UNO — V2

Rebuilt from the supplied project archive. Keeps the existing Discord.js v14 moderation commands and case storage, fixes the anti-flood module path, adds `/profile-review`, and introduces a persistent denylist screening module.

## Features
- Existing moderation: `/ban`, `/kick`, `/timeout`, `/warn`, `/unban`, `/blacklist`, `/case`, `/security`.
- New `/profile-review` command for recording review decisions against an existing case.
- `/denylist add|remove|list|link-roblox|check|scan|review|clear`.
- Screens new members and can scan current members.
- Supports Discord user-ID entries and Roblox group IDs linked to a Discord member.
- Confirmed matches can receive the configured `RED FLAG` role and lose visibility to configured restricted channels/categories. Verification/appeal channels are exempt if configured.
- Anti-raid, anti-flood, account-age risk assessment, message logs, and configured phrase review.

## Setup (Termux)
1. Install Node.js 20 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill `DISCORD_TOKEN`, `CLIENT_ID`, and `GUILD_ID`. Keep `.env` private.
4. Enable **Server Members Intent** and **Message Content Intent** in the Discord Developer Portal.
5. Configure channel IDs and denylist settings in `config/settings.json`. Set `denylist.redFlagRoleId`, restricted channel/category IDs, verification channel ID, and appeal channel ID.
6. Put the bot's highest role above the RED FLAG role and ensure the bot has Manage Roles and Manage Channels permissions.
7. Run `npm run check`, then `npm run deploy`, then `npm start`.

## Denylist notes
- Roblox group screening requires a Roblox user ID linked with `/denylist link-roblox`. Staff must verify ownership before linking. Roblox API errors and missing links remain **UNVERIFIED**, never a match.
- A Discord bot token cannot list every Discord server a user belongs to. Discord-community membership checks require a separate member-authorized OAuth2 service. This version stores Discord server IDs as reference entries but does not falsely claim it can check them.
- A denylist match is a review signal, not proof of wrongdoing. Use `/denylist review` and `/denylist clear` for staff decisions.
- `/denylist clear` removes the configured RED FLAG role and member-specific channel overrides. It does not remove unrelated roles.

## Permissions and intents
Invite scopes: `bot`, `applications.commands`. Recommended bot permissions: View Channels, Send Messages, Embed Links, Read Message History, Manage Roles, Manage Channels, Moderate Members, Kick Members, Ban Members. Enable Guild Members and Message Content privileged intents.

## Important
The repository ZIP does not include credentials. Do not upload your `.env`, bot token, or API keys to GitHub. JSON storage is intended for one bot process; migrate to a database before running multiple instances. Test in a private server before enabling restrictions in a production server.

## Discord community OAuth2 screening setup

This feature checks a member's server list only after that member explicitly authorizes the `identify` and `guilds` scopes.

1. Host PMC GUARDIAN on a server that can accept HTTPS traffic. A domain or HTTPS reverse proxy is required; do not expose the OAuth callback over plain public HTTP.
2. In Discord Developer Portal → your application → OAuth2, add this exact redirect URI: `https://YOUR-DOMAIN.example/auth/discord/callback`.
3. Copy `.env.example` to `.env` and set `OAUTH_CLIENT_SECRET`, `OAUTH_REDIRECT_URI`, `OAUTH_STATE_SECRET`, `PUBLIC_BASE_URL`, and `WEB_PORT`, alongside the existing Discord bot variables.
4. Set `OAUTH_REDIRECT_URI` to exactly the same callback URL registered in the Developer Portal. `PUBLIC_BASE_URL` is the HTTPS origin, without a trailing slash.
5. Use a long random `OAUTH_STATE_SECRET` (at least 32 characters). Keep `.env` private.
6. Run `npm install`, `npm run deploy`, and `npm start`.
7. Add denylisted community IDs with `/denylist add` → source `Discord Server ID (reference only)`. Once a member authorizes, those IDs are checked.
8. New members receive a DM verification button when their privacy settings allow bot DMs. Existing members can use `/denylist authorize`. The `authorize` subcommand is available to ordinary members; the other denylist management subcommands require Manage Server.

The OAuth callback checks the signed-in Discord account is currently in the configured PMC server before applying any screening result. It compares server IDs in memory and does not save the member's full server list or OAuth access token. A confirmed match is logged for staff review; API failures, declined authorization, expired state, or missing membership are never treated as a match. Use HTTPS and a trusted host/reverse proxy in production. The OAuth server refuses to start an authorization flow unless both public URLs use HTTPS and the state secret is at least 32 characters. This is designed for one running bot instance; pending OAuth states are held in memory and expire after 10 minutes.
