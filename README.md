# 🎄 Christmas Game Night

A party game you run from one laptop and a projector or TV. Players use their own phones as buzzers. There's nothing to install on the phones; they just scan a QR code.

- **🏆 Team Quiz Board**: teams pick a category and point value. One hidden tile is worth double.
- **🎡 Prize Wheel**: spin for prizes, or use it as a raffle with names. A team can spin it with their phone buzzer.
- **🤔 Emoji Puzzles**: guess the Christmas song or movie from the emojis.
- **📸 Who's That Kiwi?**: a famous New Zealander's photo is uncovered piece by piece. Buzz when you know who it is.
- **⏱️ Party Games & Timer**: a big countdown plus ideas for minute-long games.
- **📱 Phone buzzers**: the first team to buzz gets to answer. Phones stay connected and keep their screens on while playing.

Everything runs on your own Wi-Fi. No internet, accounts or app store needed.

## What you need

- A Windows laptop with **[Node.js](https://nodejs.org)** installed (any recent version, LTS is fine)
- A projector or TV connected to the laptop
- Phones on **the same Wi-Fi** as the laptop

## Start the game

1. Download this repo (green **Code** button → **Download ZIP**) and unzip it.
2. Double-click **`START-GAME.bat`**.
   A black window opens and the game opens in your browser at `http://localhost:3000`.
   **Keep the black window open** for the whole event.
3. If Windows asks about the firewall, click **Allow** (tick *Private networks*). Otherwise phones can't connect.
4. Press **F** for full screen and put the browser on the projector.

Other ways to start it: run `npm start` (or `node server.js`) in this folder, or press **F5** in VS Code ("🎄 Start Christmas Game").

## Run it on a server with Docker

Instead of a laptop, you can run the game on a server (home server, NAS, VPS) with Docker.

1. Get the code onto the server, e.g. `git clone https://github.com/christopherece/Christmasquiz_prj.git` (later updates: `git pull`).
2. Create a `.env` file from the example and fill it in:
   ```sh
   cp .env.example .env
   ```
   - `HOST_PORT`: the port on the server (default 3000; change it if 3000 is already used).
   - `PUBLIC_URL`: the address phones use to reach the server, e.g. `http://192.168.1.50:3000`. It goes into the QR code.
   - `HOST_KEY`: a secret for the host screen. Make one with `openssl rand -hex 16`.
   - `SETTINGS_PASSWORD`: the password for **⚙️ Settings**. Put it in single quotes if it has symbols, e.g. `SETTINGS_PASSWORD='my!pass#1'`.
   - Let the container save uploaded photos: `sudo chown -R 1000:1000 photos`
3. Start it:
   ```sh
   docker compose up -d --build
   ```
4. On the projector laptop, open **`PUBLIC_URL/?key=HOST_KEY`** (e.g. `http://192.168.1.50:3000/?key=abc123…`). Without the key the screen loads but can't control the buzzers.
5. Upload photos for "Who's That Kiwi?" in **⚙️ Settings** (see below), or copy them into the server's `photos` folder.

Logs: `docker compose logs -f`. Stop: `docker compose down`.

The game uses plain `http://`. If you put it on the public internet, put it behind a reverse proxy with HTTPS and set `PUBLIC_URL` to the `https://` address.

## Players join with their phones

1. Click **📱 Phones** on the game screen to show a QR code.
2. Players scan it (or type the address shown, e.g. `http://192.168.1.20:3000/play`). It starts with **http://**, not https.
3. Each player picks their team. That's it.

The black window prints a line like `📱 A phone opened the join page` every time a phone connects.

### Use it like an app (optional)

The buzzer behaves like an app: no zooming, no pull-to-refresh, and the screen stays on.

- **Android:** after picking a team, the buzzer goes **full screen** (no browser bars). To get an app icon, tap **⋮ → Add to Home screen**.
- **iPhone:** tap **Share ⬆︎ → Add to Home Screen**. Opening it from the red ⭐ **Buzzer** icon runs it full screen, like a real app.

The home-screen icon remembers the laptop's address. If you play on a different Wi-Fi next time, scan the new QR code instead.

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
- Tick **raffle mode** to remove each winning item after it's drawn.

## How "Who's That Kiwi?" plays

**Add your photos first:** in **⚙️ Settings → Who's That Kiwi? → ⬆ Upload photos**, pick one or more photos and type who each person is (that's the answer). You can delete photos there too.

Or put one photo per person in the **`photos`** folder yourself. The **file name is the answer**:

```
photos/
  Richie McCaw.jpg         → "Richie McCaw"
  02 Lorde.png             → "Lorde" (a number at the start isn't shown)
  03_Taika_Waititi.webp    → "Taika Waititi" (underscores become spaces)
```

Then click **🔄 Reload photos** on the game screen. Photos play in a **random order**, shuffled again each time you reload.

**Difficulty:** in **⚙️ Settings → Who's That Kiwi?**, choose how many pieces cover the photo: Easy (12), Normal (20), Hard (30), Very hard (48) or Expert (80). More pieces means each one shows less of the face. Photos in this folder are never uploaded to GitHub. Only use photos you're allowed to show.

**Playing:**
1. Press **▶ Start** (or **Space**). A new piece of the photo appears **every 3 seconds** and the buzzers open.
2. The **first team to buzz** pauses the reveal and has **10 seconds** to answer.
3. The host clicks **✔ Correct** or **✘ Wrong**:
   - **✔ Correct**: points, the full photo and name for **8 seconds**, then the next photo.
   - **✘ Wrong**, or no decision within 10 seconds: that team is **out for the rest of this photo** and can buzz again when the next photo starts. The reveal carries on for the other teams. If every team is out, the reveal stops: press **👀 Reveal**.
4. **The sooner you guess, the more it's worth:** 500 points with almost nothing showing, down to 100 when it's fully uncovered. Wrong answers don't cost points.
5. **⏸ Pause** stops the reveal (buzzers stay open). **👀 Reveal** (or **Enter**) shows the answer with no points. **◀ / ▶** change photo.

## Make it your own

Open **⚙️ Settings** on the home screen to change:

- **Teams**: names, add or remove teams, and start a new game
- **Event title**
- **Quiz questions**: one per line, written as `Category | Points | Question | Answer`
  ```
  Christmas Movies | 100 | Which reindeer has a red nose? | Rudolph
  ```
- **Emoji puzzles**: one per line, written as `Emojis | Answer`
- **Wheel prizes**: one per line, plus raffle mode
- **Who's That Kiwi?**: upload or delete photos, and choose how many pieces cover each photo

Scores, teams and your edits are saved in the browser, so a page refresh won't lose anything.

**Settings password:** if the server is started with `SETTINGS_PASSWORD` set (see the Docker section), Settings asks for it every time you open them, and locks again when you leave. Without it, Settings are open, as on a laptop.

## Keyboard shortcuts

| Key | What it does |
|---|---|
| **F** | Full screen |
| **Esc** | Close the pop-up |
| **Space** | Spin the wheel / start or pause the photo |
| **← / →** | Previous / next emoji puzzle or photo |
| **Enter** | Reveal the emoji or photo answer |

## Troubleshooting

**Phones can't open the join page**
- Turn off mobile data on the phone and check it's on the same Wi-Fi as the laptop.
- Make sure you clicked **Allow** on the Windows firewall prompt.
- Guest Wi-Fi often blocks devices from seeing each other. Instead, turn on the laptop's **Mobile hotspot** (Settings → Network & internet), connect the phones to it, then restart `START-GAME.bat`.

**"Port 3000 is already in use"**
- The game is already running in another black window. Close the extra window and use the one that's open.

**A phone shows "Reconnecting to the game…"**
- It reconnects automatically within a few seconds. Players keep their team.

**A phone's screen still turns off**
- Tap the screen once after joining (it says *🔆 Screen stays on while you play*).
- On iPhone, turn off **Low Power Mode**, which blocks this.

**Without the server**
- You can also double-click `index.html` to play on one screen without phone buzzers. The quiz then uses a manual timer.

## Files

| File | What it is |
|---|---|
| `START-GAME.bat` | Double-click to start |
| `server.js` | Small game server for the phone buzzers (no extra packages needed) |
| `index.html` | The projector screen with all the games |
| `play.html` | The phone buzzer page |
| `photos/` | Your photos for "Who's That Kiwi?" (kept private, not uploaded) |
| `manifest.webmanifest`, `icons/` | Makes the phone buzzer installable as an app (name, icon, full screen) |
| `nosleep.min.js` | [NoSleep.js](https://github.com/richtr/NoSleep.js) v0.12.0 (MIT): keeps phone screens on |
