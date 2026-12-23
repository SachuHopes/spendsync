# Architecture

## Flow

```
SMS inbox ─┐                       ┌─ ignored (codes, offers, personal, declined)
SMS receiver ─ filter ─ encrypted ─┤
App alerts ─┘  (Kotlin)   queue    ├─ statement ─ account + bill
Gmail / Outlook ───────────────────┴─ transaction ─ account ─ duplicate? ─ category ─ link ─ save
```

1. **Filter (Kotlin).** Drops one-time codes, chats and non-financial text before anything is queued or passed to JavaScript.
2. **Parse (`parsers/`).** Fixed patterns, same input gives same output. Balances are read and removed before the amount is chosen.
3. **Duplicates (`pipeline.ts`).** Same amount, currency and direction, a similar merchant, and close in time: 15 minutes for SMS and alerts, 12 hours with email, 36 hours when a message has no time. A channel reports a payment once, so two alerts from one channel are two payments. A shared bank reference always joins them.
4. **Category.** Your rules first, then known merchants, then Other, marked for review.
5. **Link.** Pairs transfers between your accounts, card repayments and refunds. Repayments and own transfers never count as spending.

A message is remembered only as a one-way hash, so it is not read twice. Its text is not saved.

## Adding a bank or country

Add an entry to `src/core/parsers/banks.ts`, add synthetic cases to `tests/messages.ts`, run `npm test`. If the bank's app name is not covered, extend `banks` in `MessageFilter.kt`.

## Database

SQLite with SQLCipher (AES-256). The random 256-bit key is in Android's secure storage. The app refuses to start if encryption is missing from the build. Layout and migrations: `src/data/schema.ts`. Amounts are whole numbers in the smallest unit (fils, paise).

| Table | Holds |
| --- | --- |
| transactions | type, direction, amount, currency, value and rate in the main currency, merchant, category, account, date, reference, confidence, review reason, linked entry, sources |
| accounts | name, bank, type, last four digits, balance and its date, limit, outstanding, minimum due, due date |
| categories, rules | built-in and custom categories; rules added or learned |
| budgets, goals, bills, alerts | planning data |
| fx | one rate per currency pair and day |
| seen | hashes of messages already read |

Indexes: transactions by date, account and category.

## Security

- PIN: salted scrypt hash in secure storage, with growing waits after five wrong tries. The PIN locks the screen. The database key is protected by the Keystore, not derived from the PIN.
- Sign-in tokens: secure storage. OAuth with PKCE in the system browser.
- Queue of new messages: AES-256-GCM with a Keystore key, kept out of backups.
- Backup: AES-256-GCM, key from the passphrase through scrypt.
- Android cloud backup and unencrypted traffic are off.
- Messages are data only. Pattern lengths are bounded, SQL uses parameters, and spreadsheet formulas are neutralised.
- AI suggestions can never set an amount, and a suggested merchant must appear in the message.
