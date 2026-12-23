# Integrations

Values go in `.env` for local builds, or in **GitHub > Settings > Secrets and variables > Actions > Variables** as `GOOGLE_CLIENT_ID`, `MICROSOFT_CLIENT_ID` and `AI_URL`. Until they are set, the app shows these sources as not set up.

## Gmail

1. In Google Cloud, create a project and enable the **Gmail API**.
2. Set up the OAuth consent screen. Add the scope `https://www.googleapis.com/auth/gmail.readonly` and your own address as a test user.
3. Create an OAuth client of type **Android**: package `ae.spendsync.app` and the SHA-1 of your signing key.
4. In the client's advanced settings, enable the **custom URI scheme**. The return address is `ae.spendsync.app:/oauthredirect`.
5. Put the client ID in `EXPO_PUBLIC_GOOGLE_CLIENT_ID`.

Limits: in testing mode, only listed test users can connect and Google ends each sign-in after seven days. `gmail.readonly` is a restricted scope, so a public release needs Google's verification. Google also requires a yearly security assessment when such data reaches a server. SpendSync keeps mail on the phone, but Google decides, so ask during verification. Turning on AI help for messages changes that answer.

## Outlook

1. In Microsoft Entra, register an app for any organisation and personal accounts.
2. Add the platform **Mobile and desktop applications** with return address `spendsync://auth`. Allow public client flows.
3. Add the delegated Microsoft Graph permission `Mail.Read`.
4. Put the application ID in `EXPO_PUBLIC_MICROSOFT_CLIENT_ID`. Some workplaces need an administrator to approve the app.

## Exchange rates

`https://api.frankfurter.dev/v2/rate/{from}/{to}?date=YYYY-MM-DD`. Free, no key. Sends two currency codes and a date. If no rate is found, the entry stays in its own currency and is left out of totals, with a note.

## AI help (optional)

Run `server/index.mjs` on any Node 22 host behind HTTPS with `ANTHROPIC_API_KEY` set, then put its address in `EXPO_PUBLIC_AI_URL`. `AI_MODEL` changes the model. Before a public release, add app attestation (Play Integrity) and shared rate limits: the address is visible inside the app. API reference: https://docs.claude.com/en/api/overview

Both uses are off until the user agrees. **Ask** sends the question and monthly totals. **Unclear messages** sends message text with long numbers removed.

## SMS and bank alerts

No keys. They need the user's permission on an Android phone.
