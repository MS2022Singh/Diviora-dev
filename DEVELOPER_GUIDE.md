# DIVIORA Music — Developer Guide (PRIVATE)

> Keep this file in a **private** repository (for example `MS2022Singh/Diviora-dev`). Do not copy it into the public
> `Diviora` repository: anything in a public repository can be read by anyone.

Contents
0. How your changes reach users (automatic updates)
0a. Public download repository Diviora-releases
0b. Publish your own folder to every user (step by step)
0c. Create the private Diviora-dev repository (step by step)
0d. Downloads: allow or block offline saving (developer switch)
0e. Google Play distribution: requirements and every step
0f. Content security: what protects your media, and the secure server (step by step)
1. What is public and what is private
2. One-time GitHub setup (secrets and variables)
3. Content sources: the three developer methods, step by step
4. Creating a catalog, step by step
5. Updating, removing and checking content
6. Building and releasing
7. Developer options on desktop
8. Troubleshooting
9. Security notes

---

## 0. How your changes reach users (automatic updates)
| You change… | Reaches installed apps… | How |
|---|---|---|
| **Content** (files in your folder / `catalog.json`) | **Automatically**: when the app starts and every hour while online (users can also tap **Library → Online → ⟳ Refresh**) | Run the publisher (§0b). No rebuild, no reinstall. |
| **The app** (new features, fixes) | **Automatically offered**: apps check once a day and at every start | Push to `main` with a higher `diviora.versionCode`. GitHub builds the installers and publishes `version.json`. |

What users see for an app update:
- **Android:** an *"Update available"* banner on Home and a notification → **Download** → **Install** → Android's confirm
  screen. The first time only, Android asks to allow DIVIORA to install apps ("Allow from this source"). Android does
  not allow sideloaded apps to update **silently**; the user always taps Install. Library, playlists and routines are kept.
- **Desktop:** a banner *"DIVIORA Music x.y.z is available"* → **Download update** → run the installer.
- Only Google Play can update fully in the background. That needs a Play Console account (one-time $25), the private
  signing key (§6) and Play review.

Requirements: apps read `version.json` from the repository the installers are published to. Today that is
`https://github.com/MS2022Singh/Diviora/releases/latest/download/version.json`; the build sets this automatically, see §0a.
That repository must be **public**, and every release needs a **higher** `diviora.versionCode` in `gradle.properties`.

## 0a. Public download repository `Diviora-releases` (set up)
`https://github.com/MS2022Singh/Diviora-releases` now has the install guide as its front page and a **Mirror releases**
job. Every hour (at minute 17), or when you click **Actions → Mirror releases → Run workflow** there, it copies the newest
release (all installers and `version.json`) from `Diviora`. No token is needed while `Diviora` is public.

Share either link with users. Both always hold the newest version:
- https://github.com/MS2022Singh/Diviora/releases/latest
- https://github.com/MS2022Singh/Diviora-releases/releases/latest (installers only, no code)

**If you later make `Diviora` private:** the mirror can no longer read it. Before switching, create a fine-grained token
(your picture → Settings → Developer settings → Personal access tokens → Fine-grained → *Only select repositories:*
`Diviora-releases` → *Contents: Read and write*) and save it in **Diviora** as the secret **`RELEASES_TOKEN`**. From then on,
`Diviora` pushes each release straight to `Diviora-releases`, and new apps check that repository for updates.

## 0b. Publish your own folder to every user (step by step)
**The idea:** users' apps cannot reach files on your computer, because your PC is not on the internet. So your folder is
**copied to free web hosting** (GitHub Pages), and the app streams it from there. One script does the copying and writes
the `catalog.json` for you, so you never edit JSON by hand. Users can **stream only**: DIVIORA has no download button.

> ⚠️ Only publish audio/video you own or have permission to distribute. Re-publishing downloaded songs, films or
> videos that belong to someone else is copyright infringement, even if you edited them.

### Part 1: install three free tools (once)
1. **Python 3**: https://www.python.org/downloads/ → install. On Windows tick **"Add python.exe to PATH"**.
2. **GitHub Desktop**: https://desktop.github.com/ → install → **Sign in to GitHub.com** with your MS2022Singh account.
   (Advanced users can use plain Git instead.)
3. *(Optional but recommended)* **FFmpeg**, which gives better titles, artists and durations from file tags.
   Windows: `winget install Gyan.FFmpeg` · macOS: `brew install ffmpeg` · Ubuntu: `sudo apt install ffmpeg`.

### Part 2: create your content website (once)
1. ✅ Done: **`MS2022Singh/diviora-content`** exists. It already holds a starter `catalog.json` (6 working demo items),
   a `media/` folder and `.nojekyll`.
2. In that repo: **Settings → Pages** → *Source:* **Deploy from a branch** → *Branch:* **main**, **/(root)** → **Save**.
   After 1–2 minutes it shows **"Your site is live at https://ms2022singh.github.io/diviora-content/"**.
3. GitHub Desktop → **File → Clone repository** → pick `MS2022Singh/diviora-content` → choose a local path, for example
   `D:\diviora-content` (Windows) or `~/diviora-content` (Mac/Linux) → **Clone**.
4. Put `publish_content.py` (in this private repo's `scripts/` folder) somewhere handy, e.g. `D:\diviora-tools\`.

### Part 3: organise your folder
```
D:\My Media\                ← the folder you publish (your originals are never changed)
   Bhajans\                  ← each subfolder becomes an album and a playlist
      cover.jpg              ← optional artwork for this folder (folder.jpg / cover.jpg / front.jpg)
      Lata Mangeshkar - Aarti.mp3     ← "Artist - Title" names give artist + title
      01 - Om Jai Jagdish.mp3
   Videos\
      Morning Prayer.mp4
```
- Best formats for every device: **MP3 or M4A** for audio, **MP4 (H.264/AAC)** for video. FLAC/OGG/WebM/MKV play on Android only.
- **DIVIORA has no size or count limit** on files, folders or the catalog. Only the *host* may: GitHub Pages refuses
  files over 100 MB and is meant for sites under about 1 GB. The publisher warns about this only when you publish to
  GitHub Pages. For unlimited sizes use Part 7 (Cloudflare R2 / S3 / your own server).
- Add `--allow-download` to the command to let users save items for offline playback (default: stream only, see §0d).

### Part 4: publish (first time)
Open a terminal (Windows: **Start → "Terminal"** or **Command Prompt**; Mac: **Terminal**) and run one line:

Windows:
```bat
py D:\diviora-tools\publish_content.py --source "D:\My Media" --site "D:\diviora-content" --base-url https://ms2022singh.github.io/diviora-content/ --name "DIVIORA Featured"
```
macOS / Linux:
```bash
python3 ~/diviora-tools/publish_content.py --source ~/"My Media" --site ~/diviora-content --base-url https://ms2022singh.github.io/diviora-content/ --name "DIVIORA Featured"
```
It prints something like `12 items (10 audio, 2 video), 2 playlists, 85.3 MB` and the **Catalog URL**. Fix any `WARN` lines it shows.

Then upload: open **GitHub Desktop** → it shows the changed files → type a summary such as *"First content"* → **Commit to
main** → **Push origin**. (Or add `--push` to the command if you use plain Git; it commits and pushes for you.)

Wait about a minute, then open `https://ms2022singh.github.io/diviora-content/catalog.json` in a browser: you should see your list.

### Part 5: connect it to the app (once)
1. `Diviora` repo → **Settings → Secrets and variables → Actions → Variables → New repository variable** →
   name `DIVIORA_CATALOG_URL`, value `https://ms2022singh.github.io/diviora-content/catalog.json` → **Add variable**.
2. **Actions → Build installers → Run workflow** (main). When it is green, the new installers point at your content.
   Because each build gets a higher version number, already-installed apps get the **"Update available"** banner, so
   existing users switch to your content after tapping Update. New users get it directly.
3. *(Optional, before step 2)* Check it on your phone: unlock **Developer options** (§3 Method B) → **Content sources** →
   paste the catalog URL → **Add source** → see **Library → Online**.

### Part 6: change content later (every time)
1. Add, replace, rename or delete files in `D:\My Media`.
2. Run the same command as Part 4.
3. GitHub Desktop → **Commit to main** → **Push origin**.
4. Done. Every installed app shows the change at its next start or within an hour. **No rebuild, no app update.**
   (Renamed or moved files count as new items, so favourites and schedules on the old ones are dropped.)

### Part 7: bigger libraries (more than ~1 GB, or files over 100 MB)
Use storage built for media, for example **Cloudflare R2** (10 GB free, no download fees):
1. Create an R2 bucket, enable its public **r2.dev** URL (or connect your own domain), and note the address,
   e.g. `https://pub-xxxx.r2.dev/`.
2. Run the publisher with `--site D:\diviora-r2 --base-url https://pub-xxxx.r2.dev/` (a plain folder, no git).
3. Upload the folder's contents to the bucket with the Cloudflare dashboard or `rclone sync D:\diviora-r2 r2:your-bucket`.
4. Use `https://pub-xxxx.r2.dev/catalog.json` as `DIVIORA_CATALOG_URL` (Part 5).

### Part 8: why not serve straight from my PC?
Possible, but not recommended: your PC would need to be on 24/7, reachable from the internet over HTTPS (router port
forwarding or a tunnel such as Cloudflare Tunnel with your own domain), and fast enough for all users at once. If it is
off, every user loses the content. Hosting (Parts 2–7) avoids all of that and is free at this scale.

## 0c. Create the private `Diviora-dev` repository (step by step)
This keeps this guide, the publisher and the catalog template private, with history and backups.
1. Sign in at **github.com** as **MS2022Singh**.
2. Top-right **+** → **New repository**.
3. **Owner:** MS2022Singh · **Repository name:** `Diviora-dev` · **Description:** "DIVIORA developer tools (private)".
4. Choose **Private**.
5. Leave **Add a README file**, **.gitignore** and **license** all **unticked**, so the repository is empty.
6. Click **Create repository**.
7. Give Claude access, if Claude's GitHub App is limited to selected repositories: github.com → your picture →
   **Settings → Applications → Installed GitHub Apps → Claude → Configure → Repository access** → add **Diviora-dev** → **Save**.
   (If it says *All repositories*, nothing to do.)
8. Tell Claude *"Diviora-dev is created"*. Claude pushes this guide, `scripts/publish_content.py`, `scripts/validate-catalog.py`
   and the `content-server/` template there.
9. On your computer: GitHub Desktop → **File → Clone repository** → `MS2022Singh/Diviora-dev`, so you always have the latest tools.
Only you (and collaborators you invite under **Settings → Collaborators**) can see it.

## 0d. Downloads: allow or block offline saving (developer switch)
**Current setting: downloads are OFF for the whole app** (`diviora.offlineDownloads=false` in `gradle.properties`, since 0.9.1).
Nobody can download anything, catalog settings below are ignored, and copies from older versions are deleted.
Only if you ever change that line to `true` do the catalog settings below apply.

By default online items are **stream only**. You decide, for **all users**, in the catalog:
| Where | Setting | Effect |
|---|---|---|
| Whole catalog | `"allowDownload": true` (publisher: `--allow-download`) | Users get **⋮ → Download for offline** on every online item |
| One item | `"download": true` or `"download": false` on that item | Overrides the catalog setting for that item |
| Turn it off later | remove `--allow-download` (or set `false`) and publish | At the next sync (start-up or within an hour) every device **deletes** its saved copies |

Saved copies live in the app's private storage, play without internet (also in routines), and are deleted when the app is uninstalled.

**Developer options → Downloads** (your device only, for testing) shows whether the built-in catalog currently allows
downloads, and has **Follow catalog / Allow / Block** to test both cases on your phone without changing what users get.
Downloads protect nothing: the media URLs are public, so a determined person can still save them. Don't publish anything
that must not be copied.

## 0e. Google Play distribution: requirements and every step
### What changes compared with GitHub downloads
| | GitHub Releases (now) | Google Play |
|---|---|---|
| Updates | App offers them, user taps Install | Fully automatic, by Play |
| Build | `github` flavor APK (self-updater, public sideload key) | **`play` flavor AAB**: no self-updater (Play forbids it), signed with your **private upload key** |
| Cost | Free | One-time **US$25** developer registration |
| Review | None | Google review for every release (hours to days) |

Both can run side by side. They use the same app id `com.diviora.music`, so a phone has one or the other. To switch, uninstall first.
⚠️ **The application id can never change after the first Play upload.** If you want your own (for example `com.ms2022singh.diviora`),
change `diviora.applicationId` in `gradle.properties` **before** step 4.

### Requirements checklist
- [ ] Google account + **Play Console developer account** (US$25, identity verification with a government ID; an organisation also needs a **D-U-N-S number**).
- [ ] **New personal accounts:** a **closed test with at least 12 testers opted in for 14 days in a row** before you can apply for production.
- [ ] **Private upload key** (`release.jks`), backed up offline (step 2). Play App Signing holds the final app signing key.
- [ ] **Target API level** at Google's current minimum (the app targets API 36; Google raises the minimum every August, so check Play Console's warnings).
- [ ] **Privacy policy** at a public URL, e.g. the `PRIVACY.md` page on GitHub, or a page on your GitHub Pages site.
- [ ] **Store listing assets:** app name (≤30 characters), short description (≤80), full description (≤4000), icon **512×512 PNG**,
      feature graphic **1024×500**, at least **2 phone screenshots** (plus 7" and 10" tablet screenshots if you offer tablets).
- [ ] **App content forms:** Data safety, Ads (none), Content rating (IARC questionnaire), Target audience (choose 13+ or 18+ unless
      you design for children), App access (no login needed), and declarations for sensitive permissions:
      **Foreground service** (type *media playback*: playing audio in the background), and **Photo and video permissions**
      (`READ_MEDIA_VIDEO`: a media player's core function is playing the user's own videos). Play may ask for a short screen recording.
- [ ] **Content rights:** everything in your catalog must be yours or licensed. Don't use YouTube or Spotify logos in the listing,
      and don't imply you are affiliated with them. Embedded YouTube/Spotify players are allowed under their terms.
- [ ] Note: Google is rolling out **developer verification for all Android apps, including APKs installed outside Play** (from
      2026 in some countries, then worldwide). Register your identity in the Android Developer Console when it applies to your
      users' countries, or GitHub APKs may not install on certified phones there.

### Step by step
1. **Create the developer account:** https://play.google.com/console/signup → choose *Personal* (or *Organisation*) →
   pay US$25 → finish identity verification (can take a few days).
2. **Create your private upload key (once)** on your computer (needs Java, e.g. from Android Studio or Temurin):
   ```bash
   keytool -genkeypair -v -keystore release.jks -alias diviora -keyalg RSA -keysize 2048 -validity 10000
   ```
   It asks for a password and your name. Keep `release.jks` and the password safe (password manager + an offline copy).
   **Never** commit it to git.
3. **Store the key as GitHub secrets** (`Diviora` → Settings → Secrets and variables → Actions → Secrets):
   - `DIVIORA_KEYSTORE_BASE64`: the file as text. macOS/Linux: `base64 -w0 release.jks` (macOS: `base64 -i release.jks`);
     Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.jks"))`. Paste the whole output.
   - `DIVIORA_KEYSTORE_PASSWORD`, `DIVIORA_KEY_ALIAS` (= `diviora`), `DIVIORA_KEY_PASSWORD` (usually the same password).
4. **Build the Play bundle:** `Diviora` → **Actions → Google Play bundle → Run workflow** (track: `none`) → when green, open the run →
   **Artifacts → play-bundle** → download → unzip → `DIVIORA-Music-Play.aab`.
   Locally instead: put `release.jks` in the project folder and run `./gradlew :app:bundlePlayRelease` with the env vars
   `DIVIORA_KEYSTORE_PASSWORD`, `DIVIORA_KEY_ALIAS`, `DIVIORA_KEY_PASSWORD`.
5. **Create the app in Play Console:** **Create app** → name *DIVIORA Music* → App, Free → accept declarations → **Create**.
6. **Set up your app** (Dashboard checklist): privacy policy URL, app access, ads, content rating, target audience, data safety
   (declare: no data collected or shared, unless you add analytics later), government apps (no), financial features (no),
   health (no), and the permission declarations above.
7. **Store listing:** **Grow → Store presence → Main store listing** → texts, icon, feature graphic, screenshots
   (take them on your phone), category **Music & Audio**, contact email.
8. **Internal testing (fast, no review wait):** **Test and release → Testing → Internal testing → Create new release** →
   accept **Play App Signing** → upload the `.aab` → release notes → **Save → Review → Roll out**. Add testers by email and open the
   opt-in link on your phone to install from Play.
9. **Closed testing (required for new personal accounts):** **Closed testing → Create track** → add **at least 12 testers**
   (email list or Google Group) → upload the same `.aab` → roll out → keep at least 12 testers opted in for **14 days**.
10. **Production:** Dashboard → **Apply for production** → answer the questions → when approved, **Production → Create new release** →
    upload the newest `.aab` → choose countries → **Roll out**. Review takes hours to a few days.
11. **Each update:** raise `diviora.versionCode` (and `versionName`) in `gradle.properties`, push to `main`, run
    **Google Play bundle**, and upload the new `.aab` to the track (or automate it, below). Play updates users' phones automatically.

### Optional: upload automatically from GitHub
1. Google Cloud Console → create a project → **IAM → Service accounts → Create** → **Keys → Add key → JSON** → download.
2. Play Console → **Users and permissions → Invite new user** → the service-account email → give *Release* permissions for DIVIORA.
3. GitHub secret `PLAY_SERVICE_ACCOUNT_JSON` = the whole JSON file text.
4. **Actions → Google Play bundle → Run workflow** with track `internal` (or `alpha` = closed, `beta` = open, `production`).
   It uploads as a **draft**; you press **Roll out** in Play Console.

## 0f. Content security: what protects your media, and the secure server (step by step)

### The honest limit
No app or service can make extraction impossible "by any method". If a person can hear it, they can record it with
another device's microphone. A rooted phone can also intercept decoded audio. Spotify, Netflix and Apple Music all
accept this. The goal is what they achieve: no **easy** way to get the files, every link short-lived and tied to the
app, and DRM for the highest tier.

### Layers built into DIVIORA (0.9.0+)
| Layer | What it stops | Status |
|---|---|---|
| **Private storage + signed links** (Worker below) | Anyone downloading your files from the internet, link sharing, scraping the catalog | You deploy it once (steps below) |
| **App key** (`X-Diviora-Key`) | Other apps or browsers fetching your catalog | GitHub secret `DIVIORA_CONTENT_KEY` |
| **Expiring links** (6 h) | Reusing a copied link later | Automatic; the app refreshes before playback |
| **Encrypted offline copies** | Copying downloaded files off the phone (USB, file manager, backup) | Automatic: AES, key held by the Android Keystore |
| **Audio capture blocked** | Screen-recorder or audio-capture apps recording DIVIORA's sound (Android 10+) | Automatic |
| **Screenshots/screen recording blocked** | Recording video or the screen | On by default (`diviora.secureMode=true` in `gradle.properties`) |
| **Widevine DRM** (optional) | Decrypting the stream itself, even on the network; hardware-protected video on L1 phones | Needs a DRM service (paid), see "Highest tier" |
| **Desktop** | The desktop app gets signed links and the app key, but no capture blocking or DRM | Treat desktop as lower security, or don't ship protected content there |

GitHub Pages (`diviora-content`) is **public by design**: anyone can download from it. Use it only for free content.
For protected content, use the secure server.

### Secure server, step by step (Cloudflare: free tier is enough to start)
**1. Account:** sign up at https://dash.cloudflare.com (free). Add a payment method only if you go beyond the free R2 allowance (10 GB storage).

**2. Private bucket:** Dashboard → **R2 Object Storage** → **Create bucket** → name `diviora-media` → **Create**.
   Do **not** enable "Public access / r2.dev". The bucket stays private.

**3. Prepare your files** with the publisher in *secure mode* (relative links that only the Worker can sign):
```bat
py publish_content.py --source "D:\My Media" --site "D:\diviora-secure" --relative-urls --name "DIVIORA Featured"
```
   (add `--allow-download` if users may save encrypted offline copies).

**4. Upload** the folder's contents to the bucket:
   - Small libraries: R2 → `diviora-media` → **Upload** → drag `catalog.json` and the `media` folder.
   - Large libraries: R2 → **Manage API tokens** → **Create API token** (Object Read & Write, this bucket) → install **rclone** →
     `rclone config` (type *s3*, provider *Cloudflare*, paste the keys and the account endpoint) →
     `rclone sync "D:\diviora-secure" r2:diviora-media --progress`. Re-run after every publish.

**5. Create the Worker:** Dashboard → **Workers & Pages** → **Create** → **Create Worker** → name `diviora-media` → **Deploy** →
   **Edit code** → delete the sample, paste the whole of `server/cloudflare-worker/worker.js` (this repo) → **Deploy**.

**6. Connect the bucket and secrets:** Worker → **Settings → Bindings → Add → R2 bucket** → variable name `MEDIA`, bucket
   `diviora-media` → Save. **Settings → Variables and Secrets → Add**:
   - `SIGNING_KEY` (type **Secret**): a long random value, e.g. from `python -c "import secrets;print(secrets.token_urlsafe(48))"`.
   - `APP_KEYS` (type **Secret**): another random value, e.g. `secrets.token_urlsafe(24)`. This is your **content key**.
   - optional `LINK_TTL_SECONDS` (Text): link lifetime, default `21600` (6 h).

**7. Test it** (replace the address with your Worker's, shown on its page, e.g. `https://diviora-media.<you>.workers.dev`):
```bash
curl -i https://diviora-media.<you>.workers.dev/catalog.json                                  # → 401 (good: no key)
curl -s -H "X-Diviora-Key: <APP_KEYS value>" https://diviora-media.<you>.workers.dev/catalog.json   # → catalog with ?exp=…&sig= links
```
   Opening a media link from that output works for 6 hours. Changing one character of `sig` gives **403**.

**8. Point the app at it:** `Diviora` → Settings → Secrets and variables → Actions:
   - **Variables:** `DIVIORA_CATALOG_URL` = `https://diviora-media.<you>.workers.dev/catalog.json`
   - **Secrets:** `DIVIORA_CONTENT_KEY` = the same value as the Worker's `APP_KEYS`
   Then **Actions → Build installers → Run workflow**. Users who update get the protected content.

**9. Optional hardening:** a custom domain (Worker → Settings → Domains & Routes); **Security → WAF → Rate limiting rules**
   (e.g. 300 requests/minute per IP on `/m/*`); **Bots → Bot Fight Mode**. Rotate the content key by adding a new one to `APP_KEYS`
   (comma-separated), rebuilding the app, and removing the old key after users have updated.

The content key is inside the app, so a skilled person can extract it from the APK. It stops casual and automated access,
not a determined reverse-engineer. That's why the links also expire and why DRM exists for the highest tier.

### Test locally before deploying
In this repo: `cd server/cloudflare-worker && node test.mjs` (security tests), or run your publisher output folder as a
local server: `APP_KEYS=dev-key node local-dev.mjs "D:\diviora-secure" 8787`.

### Highest tier: Widevine DRM (optional, paid)
For studio-grade protection (the stream itself is encrypted; on Widevine L1 phones video is decoded in protected hardware):
1. Choose a DRM service, for example PallyCon/DoveRunner, EZDRM, BuyDRM KeyOS, Axinom, or Google's Widevine partners.
   Expect a monthly fee.
2. Package each file as encrypted DASH (CENC) with their packager or **Shaka Packager**. The service gives you a
   *licence URL* and, usually, a token header.
3. Upload the packaged files (`.mpd` + segments) to the bucket, and in `catalog.json` add to each item:
```json
"drm": { "scheme": "widevine", "licenseUrl": "https://license.example.com/widevine", "headers": { "x-drm-token": "…" } }
```
DIVIORA plays these on Android automatically. DRM items are stream-only (no offline copy), can't be cast to non-DRM
receivers, and are skipped by the desktop app.

---

## 1. What is public and what is private
| Item | Who can see it |
|---|---|
| `MS2022Singh/Diviora` repository (code, README, INSTALL, USER_GUIDE, Releases) | **Everyone** (public) |
| `MS2022Singh/Diviora-releases` (optional, §0a) | Everyone (public): only needed if you make `Diviora` private |
| `MS2022Singh/diviora-content` (your published media + catalog) | Everyone (public, so apps can stream it) |
| GitHub **Secrets** (`DIVIORA_DEV_PASSPHRASE`, keystore) | Only you. They are never shown again after saving, not even to you. |
| GitHub **Variables** (`DIVIORA_CATALOG_URL`) | Repository admins in Settings. The URL itself ends up inside the app. |
| This guide, the catalog template and the validator | Only you, if kept in a private repo |
| Developer options inside the app | Only someone who knows the passphrase (release builds), or anyone running a debug build |

Anyone who had already downloaded or forked the code while it was public keeps that copy.

## 2. One-time GitHub setup
Open **https://github.com/MS2022Singh/Diviora → Settings** (top menu of the repo; you must be signed in as the owner).

### 2a. Developer passphrase (secret): exact clicks
1. Open **https://github.com/MS2022Singh/Diviora/settings/secrets/actions**. It must be the **Diviora** repository, not
   Diviora-dev, diviora-content or Diviora-releases.
2. You are on **Secrets and variables → Actions**, on the **Secrets** tab. Do not use the *Codespaces* or *Dependabot* pages.
3. Click the green **New repository secret**.
4. **Name:** `DIVIORA_DEV_PASSPHRASE` (copy it exactly: capitals, underscores, no spaces).
   **Secret:** your passphrase, e.g. `violet-river-1987-sunrise` (case-sensitive; avoid spaces at the start or end).
5. Click **Add secret**. It now appears in the list under *Repository secrets*.
6. Open **https://github.com/MS2022Singh/Diviora/actions/workflows/installers.yml** → **Run workflow** → branch `main` →
   **Run workflow**. Wait for the green tick (~20 min).
7. Check: open that run → **android** job → **Build APK** step. It must say **`Developer unlock: enabled`**.
   A yellow warning *"DIVIORA_DEV_PASSPHRASE is not set"* means steps 1–5 went to the wrong place.
8. Install the **new** APK from the download page (older APKs never unlock).
9. In the app: **Settings → About** → tap **DIVIORA Music 0.x.x** 7 times → type the passphrase (tap 👁 to check
   what you typed) → **Unlock** → *"Developer options unlocked"*.

Common mistakes: the secret was added to another repository; it was saved under *Environments*, *Codespaces* or
*Dependabot*; the name has a typo; the app was not updated after the rebuild. (The build also accepts a repository
**variable** with the same name, but a secret is better because nobody can read it back.)

### 2b. Built-in catalog URL (variable)
1. **Settings → Secrets and variables → Actions → Variables tab → New repository variable**.
2. Name: `DIVIORA_CATALOG_URL`. Value: the full https address of your `catalog.json` (see §4), for example
   `https://ms2022singh.github.io/diviora-content/catalog.json`.
3. **Add variable**, then rebuild (§2c). If the variable is missing, apps use the bundled demo catalog.

### 2c. Rebuild the installers
- **Actions** tab → **Build installers** (left list) → **Run workflow** → branch `main` → **Run workflow**.
  Any push to `main` also rebuilds.
- Wait for the green tick (about 15–25 minutes). Open the run → job **android** → step **Build APK**. The log shows
  `Developer unlock: enabled` and `Catalog: https://…`. If you see a yellow warning *"DIVIORA_DEV_PASSPHRASE secret is not set"*, repeat 2a.
- The new files are published at **https://github.com/MS2022Singh/Diviora/releases/latest** (or Diviora-releases if you set up §0a).

## 3. Content sources: the three developer methods

### Method A: publish content to **every user** (built-in catalog)
1. Create and host your catalog (§4).
2. Set the `DIVIORA_CATALOG_URL` variable (§2b).
3. Rebuild (§2c).
4. Users install or update from the Releases page. Their app shows your content in **Library → Online** and on Home.
5. From then on, edit only `catalog.json` on your server: every installed app picks up changes at start-up and every
   6 hours, with no rebuild. Rebuild again only if the catalog **URL** changes.

### Method B: test a catalog on **your own phone** (release APK + passphrase)
1. Do §2a once and install an APK built afterwards.
2. In DIVIORA: **Settings** → scroll to **About** → tap the line **DIVIORA Music 0.x.x** **7 times** quickly.
3. Enter your passphrase → **Unlock**. You see *"Developer options unlocked"*.
4. **Settings → Developer options → Content sources** appears. Paste a catalog URL (https only) → **Add source**.
   The message shows how many items were added. Check **Library → Online**.
5. **Refresh all** reloads every source immediately. **Remove** deletes a test source and its items from this phone.
6. When finished, tap **Lock developer options**. Test sources are deleted from the phone at the next sync.
   Sources added this way exist **only on that phone**. To reach users, use Method A.

### Method C: debug build over USB (no passphrase needed)
1. On a computer with the Android SDK: `./gradlew :app:assembleGithubDebug`
2. Enable **Developer options → USB debugging** on the phone, connect it by USB, then run
   `adb install -r app/build/outputs/apk/github/debug/app-github-debug.apk`
3. The debug app ("DIVIORA Music", package `com.diviora.music.debug`) installs **next to** the normal app and
   always shows **Settings → Developer options**. Never share debug APKs with users.

## 4. Creating a catalog, step by step
A catalog is one text file, `catalog.json`, that lists your media files. Your media and the catalog must be reachable
over **https://**.

### 4a. Easiest hosting: GitHub Pages (free)
1. On github.com → **+** (top right) → **New repository** → name `diviora-content` → **Public** → tick **Add a README file** →
   **Create repository**. Public is required because phones download the files directly.
2. Upload media: **Add file → Upload files** → drag MP3 / M4A / MP4 files → **Commit changes**.
   - Each file may be up to 100 MB (GitHub limit). Use simple names without spaces: `morning-song-01.mp3`.
3. Turn on Pages: repo **Settings → Pages** → *Source: Deploy from a branch* → *Branch: `main`*, folder `/ (root)` → **Save**.
   After 1–2 minutes the page shows *"Your site is live at https://ms2022singh.github.io/diviora-content/"*.
4. Each file's address is that site address plus the file name, for example
   `https://ms2022singh.github.io/diviora-content/morning-song-01.mp3`. Open it in a browser and it should play or download.
5. Create the catalog: **Add file → Create new file** → name `catalog.json` → paste the template from §4c → edit → **Commit changes**.
6. Its address is `https://ms2022singh.github.io/diviora-content/catalog.json`. Opening it in a browser shows the text.
7. Use this address in Method A (variable) or Method B (test on phone).

Other hosts work the same way: your own web server, Amazon S3 / CloudFront, Cloudflare R2, Google Cloud Storage,
Firebase Hosting, Bunny CDN. Upload the files, make them publicly readable over https, and use their URLs.

### 4b. Field reference
Top level:
| Field | Required | Meaning |
|---|---|---|
| `version` | yes | Always `1` |
| `name` | yes | Section title shown to users, for example `"DIVIORA Featured"` |
| `description` | no | For your own notes |
| `items` | yes | List of media (below), up to 5000 |
| `playlists` | no | Ready-made playlists that appear in users' Playlists tab as "<name> · <playlist>" |

Each item:
| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique, never reused, e.g. `"song-001"`. Changing it makes users lose that item's favourite or schedule. |
| `title` | yes | Shown name |
| `url` | yes | Direct https link to the file or stream |
| `type` | no (default `audio`) | `audio`, `video` or `stream` (live radio or live video) |
| `artist` | no | Artist or channel |
| `album` | no | Group name. Items with the same album appear together as a Home section. |
| `artwork` | no | https link to a square JPG/PNG (500×500 is ideal) |
| `durationMs` | no | Length in milliseconds (shown before playing) |
| `license` | no | Your own note about rights |

Playlist: `{ "id": "best", "title": "Best of", "itemIds": ["song-001", "song-002"] }`

Formats: Android plays MP3, M4A/AAC, OGG/Opus, FLAC, WAV, MP4, WebM, MKV, HLS `.m3u8`, DASH `.mpd` and Icecast.
Desktop plays MP3, M4A/AAC, WAV, AIFF, MP4 (H.264) and HLS. For both platforms, use **MP3 or M4A for audio and MP4 (H.264/AAC) for video**.

### 4c. Template (copy and edit)
```json
{
  "version": 1,
  "name": "DIVIORA Featured",
  "items": [
    { "id": "song-001", "type": "audio", "title": "Morning Song", "artist": "My Band", "album": "Morning",
      "url": "https://ms2022singh.github.io/diviora-content/morning-song-01.mp3",
      "artwork": "https://ms2022singh.github.io/diviora-content/art/morning.jpg" },
    { "id": "video-001", "type": "video", "title": "Welcome video", "album": "Videos",
      "url": "https://ms2022singh.github.io/diviora-content/welcome.mp4" },
    { "id": "radio-001", "type": "stream", "title": "My live radio", "url": "https://stream.example.com/live" }
  ],
  "playlists": [
    { "id": "morning", "title": "Morning mix", "itemIds": ["song-001"] }
  ]
}
```
JSON rules: every text in "double quotes", a comma between items but **no comma after the last one**, and matching `{ }` / `[ ]`.

### 4d. Check before publishing
- Validator (in this private repo): `python3 scripts/validate-catalog.py catalog.json` should end with `OK`. The publisher (§0b) writes the catalog for you, so most people never need §4c.
- Or paste the file into any online JSON validator to catch missing commas or quotes.
- Then use Method B to see it on your phone before telling users.

### 4e. What can't go in a catalog
YouTube, Spotify, Gaana, Amazon Music and JioSaavn **page links** are not media files. The validator rejects them.
Users can still add YouTube/Spotify/SoundCloud links themselves (**Library → +**), and those play in the official embedded players.
Publish only content you own or are licensed to distribute.

## 5. Updating, removing and checking content
- **Add:** upload the file, add an item with a **new** `id`, commit. Users see it within 6 hours, or immediately after reopening the app.
- **Change:** edit title/artwork/url, keeping the same `id`.
- **Remove:** delete the item from `catalog.json`. It disappears from users' libraries and routines at the next sync.
- **Where errors show:** Developer options → Content sources shows each source's item count, last update time and
  any error (for example "Server answered HTTP 404" or "Not a valid DIVIORA catalog").
- GitHub Pages may take a minute to publish a commit, and phones can cache for a few minutes.

## 6. Building and releasing
| Task | Command (Windows: use `gradlew.bat`) |
|---|---|
| Tests + Android lint | `./gradlew check :desktop:test` |
| Android release APK (GitHub) | `./gradlew :app:assembleGithubRelease` |
| Google Play bundle (AAB) | `./gradlew :app:bundlePlayRelease` (needs `release.jks`, §0e) |
| Desktop app (run) | `./gradlew -Pdiviora.skipAndroid=true :desktop:run` |
| Desktop installer for this OS | `./gradlew -Pdiviora.skipAndroid=true :desktop:packageMsi` / `packageDmg` / `packageDeb` |
| Local build with your catalog/passphrase | add `-Pdiviora.catalogUrl=https://… -Pdiviora.devPassphrase=…` (never commit these) |

Release flow: branch → merge into `develop` → merge into `main` → **Build installers** publishes to Releases → latest.
Bump `diviora.versionName` and `diviora.versionCode` in `gradle.properties` for each release; versionCode must always increase.
APKs on Releases use the public sideload key. For Google Play, create a private `release.jks`, store it as the
`DIVIORA_KEYSTORE_BASE64`, `DIVIORA_KEYSTORE_PASSWORD`, `DIVIORA_KEY_ALIAS` and `DIVIORA_KEY_PASSWORD` secrets, and push a `v*` tag (release.yml).

## 7. Developer options on desktop
Start DIVIORA with the environment variable `DIVIORA_DEVELOPER=1`, then open **Settings**.
- Windows (cmd): `set DIVIORA_DEVELOPER=1 && "%LOCALAPPDATA%\DIVIORA Music\DIVIORA Music.exe"` (or the install folder you chose)
- macOS: `DIVIORA_DEVELOPER=1 "/Applications/DIVIORA Music.app/Contents/MacOS/DIVIORA Music"`
- Linux: `DIVIORA_DEVELOPER=1 "/opt/diviora-music/bin/DIVIORA Music"`

## 8. Troubleshooting
| Symptom | Fix |
|---|---|
| "Developer unlock isn't set up in this build" | The APK was built without the secret. Do §2a, then §2c, and install the new APK. |
| "Wrong passphrase" | The passphrase is case-sensitive; check spaces. Changing the secret requires a rebuild and reinstall. |
| Online tab empty | Check the `DIVIORA_CATALOG_URL` value, open the URL in a browser, run the validator, and use Method B to see the error text. |
| An item shows `ERROR_CODE_IO_BAD_HTTP_STATUS` | Its `url` returns an error (wrong name or private file). Open the URL in a browser. |
| Build installers: macOS job "not acquired by runner" | A GitHub capacity issue. Run the workflow again later (Actions → Run workflow). |

## 9. Security notes
- The passphrase is stored in the APK only as a salted SHA-256 hash. Use a long passphrase (4+ words), because a short one can be guessed.
- Unlocking only enables per-device test sources. It never changes what other users see.
- The sideload signing key is public on purpose. Never use it for the Play Store.
- Rotate the passphrase by changing the secret and rebuilding.
