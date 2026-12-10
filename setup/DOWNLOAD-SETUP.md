# Locked download: one-time setup

The download button on teamdngltracker.com only works for approved emails. It works like this:

1. The website sends the email to a small Supabase function called `download`.
2. The function checks your `access` table.
3. If the email is approved, it gets a link to the newest installer from the **private** app repo's releases. The link only works for a few minutes.

The app's "Check for updates" goes through the same function, so only approved people get updates too.

Do these steps once, in this order.

## 1. Add the download log table (Supabase)

1. Open Supabase and go to **SQL Editor**.
2. Paste `setup/download.sql` and click **Run**.

This makes the `download_log` table, so you can see who downloaded which version.

## 2. Make a GitHub token that can only read the app

1. On GitHub, open your **profile picture** menu and go to **Settings**, then **Developer settings**, then **Personal access tokens**, then **Fine-grained tokens**.
2. Click **Generate new token**.
3. Fill it in:
   - **Name:** Grind Tracker download
   - **Expiration:** the longest it allows. Put a reminder in your calendar to make a new one before it runs out.
   - **Repository access:** Only select repositories, then pick **TEAMDNGL-Grind-Tracker-App**.
   - **Permissions:** under Repository permissions, set **Contents** to **Read-only**. Leave everything else as it is.
4. Click **Generate token** and copy it. You only see it once.

## 3. Give the token to Supabase

1. In Supabase go to **Edge Functions**, then **Secrets**.
2. Add a secret:
   - **Name:** `GITHUB_TOKEN`
   - **Value:** the token you just copied
3. Click **Save**.

## 4. Add the function (Supabase)

1. In **Edge Functions**, click **Deploy a new function** and choose **Via Editor**.
2. Name it exactly `download`.
3. Delete the example code, paste everything from `supabase/functions/download/index.ts`, then click **Deploy function**.
4. Open the function's **Details** or **Settings** and turn **off** "Verify JWT" (it may say "Enforce JWT verification").

   The website signs in with your publishable key, and that key isn't a JWT, so leaving this on blocks every download. The function does its own check on the email.

## 5. Put the installer on the private app repo

Pick one way.

**Automatic (recommended)**

1. Change `APP_VERSION` in `tracker.py`, for example to `2.1`, and commit.
2. Push a tag:

   ```
   git tag v2.1
   git push origin v2.1
   ```

3. GitHub Actions builds the installer and publishes it as a release on TEAMDNGL-Grind-Tracker-App.

**By hand**

1. On GitHub, open **TEAMDNGL-Grind-Tracker-App**, go to **Releases**, then **Draft a new release**.
2. Make a tag like `v2.1`.
3. Attach `TEAMDNGL Grind Tracker Setup.exe` and click **Publish release**.

The newest published release is always the one people get.

## 6. Remove the old public installers

On GitHub, open **TEAMDNGL-Grind-Tracker** (the public repo) and go to **Releases**. Delete any releases that have the installer attached. Anyone can download those, so leaving them up would skip the lock.

People on an old version of the app won't see the update in the app (it looks at the public repo). They need to download the new version once from the website. After that, their updates come through the lock.

## 7. Go live

Merge the `new-front-page` branch into `gh-pages`. The new front page goes up, and the web tracker moves to `teamdngltracker.com/app.html`.

Old links keep working:
- Overlay links like `teamdngltracker.com/?overlay&live=…`
- The admin panel at `teamdngltracker.com/#admin`

## Checking it works

1. On the website, click **Download** and enter your own approved email. The installer should start downloading.
2. Enter an email that isn't on the list. You should get the request access form.
3. To see who downloaded, run this in Supabase **SQL Editor**:

   ```sql
   select email, version, at from download_log order by at desc;
   ```
