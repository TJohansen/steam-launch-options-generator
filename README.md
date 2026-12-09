<p align="center">
  <img src="./logo.png" width="144" height="144" alt="Steam Launch Options Generator logo">
</p>

<h1 align="center">Steam Launch Options Generator</h1>

<p align="center">Build and decode Steam launch options for Linux, right in your browser.</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#generator">Generator</a> ·
  <a href="#decoder">Decoder</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

## Quick start

Run this Python 3 command from the repository directory.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://localhost:8000>. If you host the app remotely, use HTTPS to enable the browser clipboard API.

## Generator

1. **Choose your system profile.** Select your hardware and Proton build to see which Proton, HDR, and FSR options fall outside documented support. Enable **Remember my profile on this device** to save those selections in this browser. Uncheck it to remove the saved copy, or use **Clear profile** to also clear the form’s profile fields. The app sends no profile or launch data to the site owner. Check the documentation for your installed build before opting into unverified options.
2. **Find and select options.** Search by name, flag, or symptom, such as “audio crackles” or “uneven frame pacing.” Your current selections stay in place. FSR options are opt-in and depend on your Proton build, driver, and game.
3. **Copy the launch string.** Paste it into **Steam → Library → game Properties → General → Launch Options**.

The preview starts with `%command%`, which Steam replaces with the game’s launch command. Put manual environment variables before the launcher and game arguments after `%command%`. The generator preserves your quoting.

If the preview flags duplicate assignments, conflicting renderers, or competing FPS limits, review the named settings before copying.

### Gamescope and MangoHud

- **Gamescope** can set separate game and output resolutions, enable fullscreen or HDR, and capture the mouse. Install Gamescope before enabling its options. You can run either GameMode or `game-performance` inside Gamescope. [Gamescope options](https://github.com/ValveSoftware/gamescope#options)
- **MangoHud** can cap FPS directly outside Gamescope. To use the overlay with Gamescope, install MangoApp and use the game’s own FPS limiter for a cap. [MangoHud with Gamescope](https://github.com/flightlessmango/MangoHud#gamescope)

## Decoder

Open **Decoder** and paste a launch string, or select **Try an example**. This example includes a logging flag, a performance wrapper, and a game argument.

```text
PROTON_LOG=1 gamemoderun %command% -windowed
```

The breakdown explains common Proton, Gamescope, MangoHud, and game options. It groups quoted values and known flag arguments. Your input stays in the browser, where shell expansions and inline scripts are displayed as text.

Choose **Preview in generator** to see which flags can become controls, which will stay in the manual fields, and the resulting command. **Import into generator** replaces your current launch options and keeps your system profile. Commands containing shell operators or multiple lines stay in the decoder.

## Troubleshooting

- **A game fails to start under Proton.** Enable the Proton debug log, then look in your home folder for `steam-<appid>.log`. [Proton runtime options](https://github.com/ValveSoftware/Proton#runtime-config-options)
- **You use lsfg-vk and suspect frame generation.** Turn it off for that game and try launching again. [lsfg-vk environment variables](https://lsfg-vk.dev/docs/configuration/environment-variables/)

For game reports and technical references behind these options, see the [Steam top 20 flag review](./STEAM-FLAG-RESEARCH.md).

## GitHub Pages

Set **Settings → Pages → Source** to **GitHub Actions**. The Pages workflow packages the listed browser assets and deploys the site on pushes to `main`. [Pages workflow](./.github/workflows/pages.yml) · [Repository publishing guidance](./AGENTS.md)

## Credits

The form and copyable preview draw on [SteamCommandGen](https://github.com/N3ruk/SteamCommandGen) and [Gamescope GUI](https://github.com/sidewalksndskeletons/gamescope-gui). Option names follow the [Proton-CachyOS documentation](https://github.com/CachyOS/proton-cachyos).
