# Steam launch options generator

A static web app for building and understanding Steam launch strings on Linux.

Run `python3 -m http.server 8000 --bind 127.0.0.1` from this directory, then open `http://localhost:8000`. Use HTTPS when hosting remotely to enable the browser clipboard API.

The preview starts with Steam’s `%command%` placeholder. FSR switches are opt-in and depend on the selected Proton build, driver, and game. Manual flags can go before the launcher as environment variables or after the Steam placeholder as game arguments. Quoting inside the field is preserved.

Open **Decoder** and paste a launch string to see what each part does. The decoder groups quoted values and known flag arguments, and explains common Proton, Gamescope, MangoHud, and game options. It reads the pasted text locally. Shell expansions and inline shell scripts are shown as text.

The form and copyable preview draw on [SteamCommandGen](https://github.com/N3ruk/SteamCommandGen) and [Gamescope GUI](https://github.com/sidewalksndskeletons/gamescope-gui). Option names follow the [Proton-CachyOS documentation](https://github.com/CachyOS/proton-cachyos).

The system profile starts blank. Search matches option names and flags without changing the launch string. The profile marks Proton, HDR, and FSR options outside documented build or hardware support. Choose a matching profile or opt in to unverified options. Use the build documentation to check support in the Proton version you installed.

Gamescope can set the resolution the game sees, scale it to a separate output resolution, and set fullscreen, mouse capture, or HDR. Install Gamescope before using its options. If you enable the MangoHud overlay with Gamescope, install MangoApp and use the game's FPS limiter for a cap. Outside Gamescope, the app can set a MangoHud cap directly. GameMode and game-performance can each run inside Gamescope, with one performance wrapper selectable at a time. [Gamescope options](https://github.com/ValveSoftware/gamescope#options) · [MangoHud with Gamescope](https://github.com/flightlessmango/MangoHud#gamescope)

For a game that fails to start under Proton, enable the debug log and look in your home folder for `steam-<appid>.log`. If you have installed the lsfg-vk frame generation layer, you can turn it off for a single game to see whether it affects startup. [Proton runtime options](https://github.com/ValveSoftware/Proton#runtime-config-options) · [lsfg-vk environment variables](https://lsfg-vk.dev/docs/configuration/environment-variables/)

See the [Steam top 20 flag review](STEAM-FLAG-RESEARCH.md) for the game reports and technical references behind the troubleshooting options.

## GitHub Pages

The Pages workflow deploys the browser assets on pushes to `main` after GitHub Pages is set to **GitHub Actions** in the repository settings. The workflow copies the listed app files into its deployment artifact. See [repository instructions](AGENTS.md) for publishing guidance.
