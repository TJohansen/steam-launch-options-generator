# Steam top 20 launch option review

Snapshot from Steam’s [Most Played chart](https://store.steampowered.com/charts/mostplayed), ranked by current players as retrieved on November 25, 2026. Compatibility screening uses ProtonDB’s individual title summaries and the [November 1 ProtonDB report export](https://github.com/bdefore/protondb-data/blob/master/reports/reports_nov1_2026.tar.gz). Reported fixes are specific to the game, driver, session, and build that the reporter used.

| Rank | Title | Review |
| --- | --- | --- |
| 1 | [Counter-Strike 2](https://www.protondb.com/app/730) | Native SDL X11 cursor workaround. Kept the existing Feral GameMode option. |
| 2 | [Dota 2](https://www.protondb.com/app/570) | Native PulseAudio workaround for audio dropouts. |
| 3 | [PUBG: BATTLEGROUNDS](https://www.protondb.com/app/578080) | Excluded. Recent reports describe blocked play. |
| 4 | [ROB RUN](https://www.protondb.com/app/4262460) | Excluded. ProtonDB rates it Borked. |
| 5 | [Bongo Cat](https://www.protondb.com/app/3419430) | Mixed results. No verified launch flag selected. |
| 6 | [Team Fortress 2](https://www.protondb.com/app/440) | Native SDL Wayland cursor workaround. |
| 7 | [Apex Legends™](https://www.protondb.com/app/1172470) | Excluded. Recent reports describe blocked play despite the older Silver rating. |
| 8 | [Deadlock](https://www.protondb.com/app/1422450) | Reports suggest a Vulkan renderer argument. Left out pending independent confirmation of the game-specific switch. |
| 9 | [Wallpaper Engine](https://www.protondb.com/app/431960) | Mixed results. No verified launch flag selected. |
| 10 | [Grand Theft Auto V Enhanced](https://www.protondb.com/app/3240220) | Single-player reports were usable. No online workaround or launch flag selected. |
| 11 | [Slay the Spire 2](https://www.protondb.com/app/2868840) | No verified launch flag selected. |
| 12 | [Desktop Wallet Heroes](https://www.protondb.com/app/5052450) | No ProtonDB summary or reports in the export. |
| 13 | [Phantom Blade Zero](https://www.protondb.com/app/4115450) | DXR disable workaround for shader compilation hangs. |
| 14 | [TBH: Task Bar Hero](https://www.protondb.com/app/3678970) | No verified launch flag selected. |
| 15 | [Grand Theft Auto V Legacy](https://www.protondb.com/app/271590) | Single-player reports were usable. No online workaround or launch flag selected. |
| 16 | [Call of Duty®](https://www.protondb.com/app/1938090) | Excluded. ProtonDB rates it Borked. |
| 17 | [Rust](https://www.protondb.com/app/252490) | Mixed results with multiplayer restrictions. No launch flag selected. |
| 18 | [Delta Force](https://www.protondb.com/app/2507950) | Recent reports skew toward blocked play. No launch flag selected. |
| 19 | [Probably Stolen - Cyberpunk Shopkeeper Sim](https://www.protondb.com/app/4348910) | No verified launch flag selected. |
| 20 | [Cyberpunk 2077](https://www.protondb.com/app/1091500) | DXR disable and Vulkan opacity micromap workarounds for crashes. |

## Flags selected

- `SDL_VIDEODRIVER=x11` and `SDL_VIDEODRIVER=wayland` select the SDL video backend when the native game uses SDL and the selected backend is present. The session must provide X11/XWayland or Wayland respectively. [SDL video driver selection](https://github.com/libsdl-org/SDL/blob/SDL2/src/video/SDL_video.c)
- `-sdlaudiodriver pulse` is a Dota 2 game argument that requests its PulseAudio backend. Reports of the audio dropout workaround vary. [Valve’s Dota 2 issue tracker](https://github.com/ValveSoftware/Dota-2/issues/3399)
- `VKD3D_CONFIG=nodxr` disables DirectX Raytracing exposure in vkd3d-proton. A game that requires DXR can fail with this enabled. [vkd3d-proton environment variables](https://github.com/HansKristian-Work/vkd3d-proton#environment-variables)
- `VKD3D_DISABLE_EXTENSIONS=VK_KHR_opacity_micromap,VK_EXT_opacity_micromap` tells vkd3d-proton to skip those Vulkan extensions while leaving other ray-tracing capabilities available where supported. The KHR extension supersedes the EXT variant. [vkd3d-proton environment variables](https://github.com/HansKristian-Work/vkd3d-proton#environment-variables) · [Khronos Vulkan registry](https://github.com/KhronosGroup/Vulkan-Headers/blob/main/registry/vk.xml)

Environment assignments go before the launcher, and the Dota 2 argument goes after `%command%`. The generator and browser checks verify command construction. In-game results come from the linked reports.

## Follow-up review on November 30, 2026

I used the [Steam Most Played chart](https://store.steampowered.com/charts/mostplayed) to choose another group across competitive games, RPGs, and simulators. In the ProtonDB export I reviewed recent reports for Deadlock, Red Dead Redemption 2, Warframe, VRChat, War Thunder, Marvel Rivals, Dead by Daylight, Path of Exile, Baldur’s Gate 3, Overwatch, ARC Raiders, Cyberpunk 2077, Elden Ring, Project Zomboid, Palworld, Euro Truck Simulator 2, and Dota 2. I included Elden Ring as an additional DirectX 12 and controller case. These flags are optional troubleshooting tools. Hardware and Proton version can change the result.

| Launch parameter | Game evidence | What it does |
| --- | --- | --- |
| `DXVK_HUD=compiler` | Used in an [Overwatch report](https://www.protondb.com/app/2357570) | Shows shader compilation activity for games using DXVK. [DXVK HUD documentation](https://github.com/doitsujin/dxvk#hud) |
| `PROTON_USE_SDL=1` | An [Elden Ring report](https://www.protondb.com/app/1245620) used it for unwanted camera rotation with a controller | Chooses SDL as the controller input path on supported forks. [Proton-CachyOS](https://github.com/CachyOS/proton-cachyos#configuration-options) · [GE-Proton](https://github.com/GloriousEggroll/proton-ge-custom) |
| `PROTON_NO_NTSYNC=1` | A [Deadlock report in Valve’s issue tracker](https://github.com/ValveSoftware/Proton/issues/9715) used it to get the game to open | Disables NTSync on builds that use it. [Valve Proton runtime options](https://github.com/ValveSoftware/Proton/tree/proton_11.0#runtime-config-options) |
| `PROTON_NO_FSYNC=1` | A [Red Dead Redemption 2 report](https://www.protondb.com/app/1174180) used it alongside an ESync switch | Disables FSync on builds that use it. That report changed two settings, so it cannot establish which one helped. [Valve Proton runtime options](https://github.com/ValveSoftware/Proton/tree/proton_11.0#runtime-config-options) |
| `VKD3D_CONFIG=no_upload_hvv` | An [Elden Ring report](https://www.protondb.com/app/1245620) used it for a crash | Stops vkd3d-proton from allocating upload buffers in CPU-accessible VRAM and can reduce performance. [vkd3d-proton environment variables](https://github.com/HansKristian-Work/vkd3d-proton#environment-variables) |
