# Google Play checklist

Policies change. Check each linked page on the day you submit.

**Decide first**
- [ ] Is the name SpendSync free to use in your countries and on Google Play?
- [ ] Is `ae.spendsync.app` the package name you want? It can never change after release.

**SMS permission: the biggest risk**
- [ ] Read the policy: https://support.google.com/googleplay/android-developer/answer/9047303. SMS access is restricted to default SMS apps, with listed exceptions that need Google's approval. Confirm that a money management app is still a listed exception, and which permissions it covers.
- [ ] Complete the **Permissions Declaration** for `READ_SMS` and `RECEIVE_SMS`.
- [ ] Record a video: the explanation screen, the permission prompt, an SMS becoming an entry.
- [ ] Put automatic tracking from SMS in the first lines of the store description.
- [ ] Have a fallback: without approval, remove the two permissions and the receiver from the module's manifest. Bank alerts, email and manual entry still work.

**Privacy**
- [ ] Privacy policy reviewed, completed and hosted at a public address, and linked in the app.
- [ ] Data safety form matches the app, including AI help if you turn it on.
- [ ] Financial features declaration completed.
- [ ] Notification access explained in the listing.

**Google and Microsoft**
- [ ] OAuth verification for `gmail.readonly` finished, or Gmail left out of the first release.
- [ ] Microsoft publisher verification.

**Build and test**
- [ ] Private release key created, backed up, Play App Signing on.
- [ ] `npm run check` passes, and the bundle is built with a raised `versionCode`.
- [ ] Tested on real phones: Android 13, 14, 15 and later, and at least one Samsung and one Xiaomi, which limit background work.
- [ ] Real messages from each supported bank checked by their owners.
- [ ] App lock, backup and restore, delete all data, email disconnect tested on a phone.
- [ ] Independent security test done.
- [ ] Personal developer accounts: closed testing requirement met.
