# 🎄 Christmas Game Night

A party game for a projector or TV. Players use their own phones as buzzers. There's nothing to install on the phones; they just scan a QR code.

- **🏆 Team Quiz Board**: teams pick a category and point value. One hidden tile is worth double.
- **🎡 Prize Wheel**: spin for prizes, or use it as a raffle with names. A team can spin it with their phone buzzer.
- **🤔 Emoji Puzzles**: guess the Christmas song or movie from the emojis.
- **📸 Who's That Kiwi?**: a famous New Zealander's photo is uncovered piece by piece. Buzz when you know who it is.
- **⏱️ Party Games & Timer**: a big countdown plus ideas for minute-long games.
- **📱 Phone buzzers**: the first team to buzz gets to answer. Phones stay connected and keep their screens on while playing.

Run it on **a laptop** (simplest) or on **a server with Docker** (always on, and you can lock Settings with a password). Either way it works on your own Wi-Fi, with no accounts or app store.

## What you need

- A projector or TV for the game screen
- Phones on **the same Wi-Fi** as the game (or able to reach your server's address)
- One of:
  - **A laptop** (Windows, Mac or Linux) with **[Node.js](https://nodejs.org)** installed (any recent version, LTS is fine), or
  - **A server with Docker** and Docker Compose (see [Run it on a server with Docker](#run-it-on-a-server-with-docker))

## Start the game on a laptop

**Windows:**
1. Download this repo (green **Code** button → **Download ZIP**) and unzip it.
2. Double-click **`START-GAME.bat`**.
   A black window opens and the game opens in your browser at `http://localhost:3000`.
   **Keep the black window open** for the whole event.
3. If Windows asks about the firewall, click **Allow** (tick *Private networks*). Otherwise phones can't connect.
4. Press **F** for full screen and put the browser on the projector.

**Mac or Linux:** open a terminal in this folder and run `npm start` (or `node server.js`), then open `http://localhost:3000`. On a Mac, click **Allow** if it asks whether `node` may accept incoming connections.

You can also press **F5** in VS Code ("🎄 Start Christmas Game").

**Before guests arrive,** open **⚙️ Settings** and set up the teams. Phones can only pick a team once the game screen has sent them the team list.

## Run it on a server with Docker

The game runs in a container on your server (home server, NAS, VPS). You open the game screen from any laptop on the network.

### 1. Get the code

```sh
git clone https://github.com/christopherece/Christmasquiz_prj.git christmas-game
cd christmas-game
```

### 2. Create the `.env` file

`.env` holds your settings and secrets. It's never committed to git, so you create it once on the server and `git pull` leaves it alone.

```sh
cp .env.example .env
nano .env
```

| Setting | What it is | Example |
|---|---|---|
| `HOST_PORT` | Port on the server. Change it if 3000 is already used. | `3080` |
| `PUBLIC_URL` | The address phones use to reach the game. It goes into the QR code. Use the same port as `HOST_PORT`, or your `https://` domain if you use a reverse proxy. | `http://192.168.1.50:3080` |
| `HOST_KEY` | Secret that gives a browser control of the game. Make one with `openssl rand -hex 16`. | `71f3…` |
| `SETTINGS_PASSWORD` | Password for **⚙️ Settings**. Put it in **single quotes** if it has symbols like `! @ # $`. | `'my!pass#1'` |

Save with **Ctrl+O**, **Enter**, then exit with **Ctrl+X**.

### 3. Let the container save uploaded photos

```sh
sudo chown -R 1000:1000 photos
```

### 4. Start it

```sh
docker compose up -d --build
docker compose logs
```

The logs should show the phone address and `Settings: 🔒 password protected`.

### 5. Open the game screen

On the projector laptop, open **`PUBLIC_URL/?key=HOST_KEY`**, for example `http://192.168.1.50:3080/?key=71f3…`.

You need the `?key=…` part. Without it the screen loads, but it can't control the buzzers and phones won't see the teams. Bookmark this link, and don't show it on the projector.

### Updating

```sh
cd ~/christmas-game
git pull
docker compose up -d --build
```

Other commands: `docker compose logs -f` (follow the logs), `docker compose down` (stop), `docker compose up -d --force-recreate` (restart after editing `.env`).

### Behind Nginx Proxy Manager (HTTPS and a domain name)

1. Add a **Proxy Host**:
   - **Domain Names:** e.g. `quiz.yourdomain.com`
   - **Scheme:** `http`, **Forward Hostname / IP:** your server's IP, **Forward Port:** your `HOST_PORT`
   - **Block Common Exploits:** on
   - **SSL** tab: request a Let's Encrypt certificate, turn on **Force SSL** and **HTTP/2**
2. In the **Advanced** tab, add this so buzzes arrive instantly (replace the address with your server's IP and port):
   ```nginx
   location /events {
       proxy_pass http://192.168.1.50:3080;
       proxy_http_version 1.1;
       proxy_set_header Connection "";
       proxy_buffering off;
       proxy_cache off;
       proxy_read_timeout 1h;
   }
   client_max_body_size 25m;
   ```
   The last line lets photo uploads of up to 20 MB through the proxy.
3. In `.env`, set `PUBLIC_URL=https://quiz.yourdomain.com` (no port), then run `docker compose up -d --force-recreate`.
4. Open `https://quiz.yourdomain.com/?key=HOST_KEY` on the projector laptop.

If the game is reachable from the internet, anyone with the link can open the join page and buzz. They can't control the game or open Settings without the key and the password.

## Players join with their phones

1. Click **📱 Phones** on the game screen to show a QR code.
2. Players scan it, or type the address shown (e.g. `http://192.168.1.20:3000/play`). On a laptop or plain server the address starts with **http://**, not https.
3. Each player picks their team. That's it.

The black window (or `docker compose logs`) prints a line like `📱 A phone opened the join page` every time a phone connects.

### Use it like an app (optional)

The buzzer behaves like an app: no zooming, no pull-to-refresh, and the screen stays on.

- **Android:** after picking a team, the buzzer goes **full screen** (no browser bars). To get an app icon, tap **⋮ → Add to Home screen**.
- **iPhone:** tap **Share ⬆︎ → Add to Home Screen**. Opening it from the red ⭐ **Buzzer** icon runs it full screen, like a real app.

The home-screen icon remembers the game's address. If the address changes (for example a laptop on a different Wi-Fi), scan the new QR code instead.

## How the quiz plays

1. Click a tile. The question appears.
2. Players get **5 seconds to read**, then the buzzers open automatically.
3. The **first team to buzz has 10 seconds** to answer. Everyone else is locked out.
4. The host clicks **✔ Correct** or **✘ Wrong**:
   - **✔ Correct**: the team gets the points, the answer is shown for **8 seconds**, then it returns to the board.
   - **✘ Wrong**, or no decision within 10 seconds: the team **loses** the points, and the buzzers reopen so the **other teams can steal**.
5. Stuck? Use **👀 Reveal answer** or **🙅 Nobody got it**.

## How the prize wheel plays

- Click the wheel, press **SPIN**, or press **Space** to spin it yourself.
- Or click **🔔 Let a phone spin**: the first team to buzz spins the wheel.
- The prize shows for **10 seconds**, then closes and the buzzers reopen for the next team.
- Change the prizes, and turn on **raffle mode** (each winning item is removed after it's drawn), in **⚙️ Settings → 🎡 Prize Wheel**. The **⚙️ Change the prizes** button next to the wheel takes you there.

## How "Who's That Kiwi?" plays

**Add your photos first:** in **⚙️ Settings → Who's That Kiwi?**, click **⬆ Upload photos** and pick one or more photos. Type who each person is: that's the answer players must guess. Camera names like `IMG_4821` are left blank so you don't forget. You can delete photos there too.

Uploads must be JPG, PNG, WebP or GIF, up to 20 MB each. If a name is already used, you're asked before the old photo is replaced.

You can also put photos in the **`photos`** folder yourself. The **file name is the answer**:

```
photos/
  Richie McCaw.jpg         → "Richie McCaw"
  02 Lorde.png             → "Lorde" (a number at the start isn't shown)
  03_Taika_Waititi.webp    → "Taika Waititi" (underscores become spaces)
```

Then click **🔄 Reload photos** on the game screen. Photos play in a **random order**, shuffled again each time you reload.

**Difficulty:** in **⚙️ Settings → Who's That Kiwi?**, choose how many pieces cover the photo: Easy (12), Normal (20), Hard (30), Very hard (48) or Expert (80). More pieces means each one shows less of the face.

Photos stay on your laptop or server and are never committed to GitHub. Only use photos you're allowed to show.

**Playing:**
1. Press **▶ Start** (or **Space**). A new piece of the photo appears **every 3 seconds** and the buzzers open.
2. The **first team to buzz** pauses the reveal and has **10 seconds** to answer.
3. The host clicks **✔ Correct** or **✘ Wrong**:
   - **✔ Correct**: points, the full photo and name for **8 seconds**, then the next photo.
   - **✘ Wrong**, or no decision within 10 seconds: that team is **out for the rest of this photo** and can buzz again when the next photo starts. The reveal carries on for the other teams. If every team is out, the reveal stops: press **👀 Reveal**.
4. **The sooner you guess, the more it's worth:** 500 points with almost nothing showing, down to 100 when it's fully uncovered. Wrong answers don't cost points.
5. **⏸ Pause** stops the reveal (buzzers stay open). **👀 Reveal** (or **Enter**) shows the answer with no points. **◀ / ▶** change photo.

## Settings

Open **⚙️ Settings** on the home screen to change:

- **👥 Teams**: names, add or remove teams (up to 8), and **🔄 New game** to reset scores and the board. The **👥 Teams** button on the quiz board also opens this.
- **Event title** and **seconds per quiz question**
- **📸 Who's That Kiwi?**: upload or delete photos, and choose the difficulty
- **🎡 Prize Wheel**: the items on the wheel (one per line) and raffle mode
- **Quiz questions**: one per line, written as `Category | Points | Question | Answer`
  ```
  Christmas Movies | 100 | Which reindeer has a red nose? | Rudolph
  ```
- **Emoji puzzles**: one per line, written as `Emojis | Answer`

Scores, teams, questions and prizes are saved in the game screen's browser, so a page refresh won't lose anything. Use the same browser on the same laptop for the whole event.

### Settings password

When the server has `SETTINGS_PASSWORD` set, Settings ask for the password every time you open them, and lock again as soon as you leave (or click **🔒 Lock settings**). After 10 wrong passwords, that device has to wait 5 minutes.

- **Docker:** set it in `.env` (see above). The server won't start without it.
- **Laptop:** Settings are open by default. To lock them, start the server with the password, e.g. `SETTINGS_PASSWORD='my!pass#1' npm start` on Mac or Linux.

The server checks the password before any photo upload or delete. The lock screen keeps guests out of Settings, but because questions and prizes are saved in the browser, it won't stop someone using the browser's developer tools on the game laptop itself.

## Keyboard shortcuts

| Key | What it does |
|---|---|
| **F** | Full screen |
| **Esc** | Close the pop-up |
| **Space** | Spin the wheel / start or pause the photo |
| **← / →** | Previous / next emoji puzzle or photo |
| **Enter** | Reveal the emoji or photo answer |

## Troubleshooting

**Phones show "Waiting for the host to set up the teams…"**
- The game screen isn't connected as host. On a server, open it with the **`?key=…`** link. Click **📱 Phones**: a yellow ⚠ warning means the key is missing or wrong.
- Check the teams in **⚙️ Settings**.

**Phones can't open the join page**
- Turn off mobile data on the phone and check it's on the same Wi-Fi as the laptop or server.
- On Windows, make sure you clicked **Allow** on the firewall prompt. On an Ubuntu server with the firewall on, run `sudo ufw allow 3080/tcp` (your `HOST_PORT`).
- Guest Wi-Fi often blocks devices from seeing each other. Instead, turn on the laptop's **Mobile hotspot** (Settings → Network & internet), connect the phones to it, then restart `START-GAME.bat`.
- Check that `PUBLIC_URL` in `.env` is an address the phones can reach.

**Phones are stuck on "Connecting to the game…" behind a proxy**
- Add the `location /events` block from the Nginx Proxy Manager section.

**"Port 3000 is already in use"**
- Laptop: the game is already running in another black window. Close the extra window and use the one that's open.
- Docker: another service uses that port. Set a different `HOST_PORT` (and the same port in `PUBLIC_URL`), then `docker compose up -d`.

**Docker won't start: "required variable … is missing"**
- `.env` is missing a setting, or isn't in the same folder as `docker-compose.yml`. Run `ls -a` and `cat .env` to check.

**Photo upload fails**
- "The server is not allowed to write to the photos folder": run `sudo chown -R 1000:1000 photos` in the project folder on the server.
- "Photo is too big": the limit is 20 MB. Behind a proxy, add `client_max_body_size 25m;` (see above).
- "Settings are locked": the server restarted. Open Settings and enter the password again.

**A phone shows "Reconnecting to the game…"**
- It reconnects automatically within a few seconds. Players keep their team.

**A phone's screen still turns off**
- Tap the screen once after joining (it says *🔆 Screen stays on while you play*).
- On iPhone, turn off **Low Power Mode**, which blocks this.

**Without the server**
- You can also double-click `index.html` to play on one screen without phone buzzers. The quiz then uses a manual timer, and photo upload isn't available.

## Files

| File | What it is |
|---|---|
| `START-GAME.bat` | Double-click to start on Windows |
| `server.js` | Small game server for the phone buzzers, photos and Settings password (no extra packages needed) |
| `index.html` | The projector screen with all the games |
| `play.html` | The phone buzzer page |
| `photos/` | Your photos for "Who's That Kiwi?" (kept private, never committed) |
| `Dockerfile`, `docker-compose.yml` | Run the game on a server with Docker |
| `.env.example` | Template for the server's `.env` file (port, address, host key, Settings password) |
| `manifest.webmanifest`, `icons/` | Makes the phone buzzer installable as an app (name, icon, full screen) |
| `nosleep.min.js` | [NoSleep.js](https://github.com/richtr/NoSleep.js) v0.12.0 (MIT): keeps phone screens on |
