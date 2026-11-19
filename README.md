# DIVIORA Music — Developer Guide (PRIVATE)

> Keep this file in a **private** repository (for example `MS2022Singh/Diviora-dev`). Do not copy it into the public
> `Diviora` repository: anything in a public repository can be read by anyone.

Contents
0. How your changes reach users (automatic updates)
0a. Optional: private code with a public download repository
0b. Publish your own folder to every user (step by step)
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

## 0a. Optional: keep the code private with a separate public download repository
**Current setup (no action needed):** `Diviora` is public and installers are published to its own Releases page
(https://github.com/MS2022Singh/Diviora/releases/latest).

Do the steps below **only if you want to make `Diviora` private**. Users then download from a separate **public**
repository holding just the installers and the install guide. Set it up **before** switching `Diviora` to private:
while `Diviora` is private, its Releases page and `version.json` are unreachable for users and apps.
1. github.com → **+** → **New repository** → name **`Diviora-releases`** → **Public** → tick **Add a README file** → **Create repository**.
2. Create a token that can publish there: your profile picture → **Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token**.
   - Token name: `diviora-releases-publisher` · Expiration: 1 year (set a calendar reminder to renew it)
   - **Repository access → Only select repositories → `MS2022Singh/Diviora-releases`**
   - **Permissions → Repository permissions → Contents → Read and write**
   - **Generate token** → **copy it now** (it is shown only once).
3. `Diviora` repo → **Settings → Secrets and variables → Actions → Secrets → New repository secret** → name **`RELEASES_TOKEN`**,
   paste the token → **Add secret**.
4. `Diviora` → **Actions → Build installers → Run workflow** (main). When it is green, the files and the install guide appear at
   **https://github.com/MS2022Singh/Diviora-releases/releases/latest**. Share that link with users.
5. If a build log says *"Tag creation … is blocked by repository rules"*, open that repository's **Settings → Rules → Rulesets**
   and delete or disable the tag ruleset (or add *Repository admin* as a bypass).

Every later push to `main` publishes a new version there (tag `v<version>`), and apps built from then on check it for updates.
Apps installed earlier keep checking the old location, so users install the first build from the new location by hand once.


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
1. github.com → **+** → **New repository** → name **`diviora-content`** → **Public** → tick **Add a README file** → **Create repository**.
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
- Keep each file **under 100 MB** and the total **under about 1 GB** (GitHub limits). For more, see Part 7.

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

### 2a. Developer passphrase (secret)
1. **Settings → Secrets and variables → Actions → Secrets tab → New repository secret**.
2. Name: `DIVIORA_DEV_PASSPHRASE` (exactly, in capitals).
3. Secret: a long passphrase you will remember, for example `violet-river-1987-sunrise`. Letters, numbers and dashes
   are safest. It is case-sensitive.
4. **Add secret**.
5. Rebuild (§2c). **The passphrase only works in APKs built after the secret was saved.** An APK built earlier
   says *"Developer unlock isn't set up in this build"* (older versions said "Wrong passphrase").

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
1. On a computer with the Android SDK: `./gradlew :app:assembleDebug`
2. Enable **Developer options → USB debugging** on the phone, connect it by USB, then run
   `adb install -r app/build/outputs/apk/debug/app-debug.apk`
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
| Android release APK | `./gradlew :app:assembleRelease` |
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
