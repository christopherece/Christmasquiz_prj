# 🎄 Christmas Game Night

A party game you run from one laptop and a projector or TV. Players use their own phones as buzzers. There's nothing to install on the phones; they just scan a QR code.

- **🏆 Team Quiz Board**: teams pick a category and point value. One hidden tile is worth double.
- **🎡 Prize Wheel**: spin for prizes, or use it as a raffle with names. A team can spin it with their phone buzzer.
- **🤔 Emoji Puzzles**: guess the Christmas song or movie from the emojis.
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

## Players join with their phones

1. Click **📱 Phones** on the game screen to show a QR code.
2. Players scan it (or type the address shown, e.g. `http://192.168.1.20:3000/play`). It starts with **http://**, not https.
3. Each player picks their team. That's it.

The black window prints a line like `📱 A phone opened the join page` every time a phone connects.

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

## Make it your own

Open **⚙️ Settings** on the home screen to change:

- **Event title**
- **Quiz questions**: one per line, written as `Category | Points | Question | Answer`
  ```
  Christmas Movies | 100 | Which reindeer has a red nose? | Rudolph
  ```
- **Emoji puzzles**: one per line, written as `Emojis | Answer`
- **Wheel prizes**: edit them right next to the wheel

Scores, teams and your edits are saved in the browser, so a page refresh won't lose anything.

## Keyboard shortcuts

| Key | What it does |
|---|---|
| **F** | Full screen |
| **Esc** | Close the pop-up |
| **Space** | Spin the wheel |
| **← / →** | Previous / next emoji puzzle |
| **Enter** | Reveal the emoji answer |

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
| `nosleep.min.js` | [NoSleep.js](https://github.com/richtr/NoSleep.js) v0.12.0 (MIT): keeps phone screens on |
