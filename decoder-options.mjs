const protonSwitches = {
  PROTON_NO_WM_DECORATION: 'Uses Wine’s window decorations instead of the window manager’s on supported Proton-CachyOS builds.',
  PROTON_USE_WINE_VIRTUAL_DESKTOP: 'Appears to request a Wine virtual desktop. The exact switch is unverified and may depend on the Proton build.',
  PROTON_DLSS_UPGRADE: 'Downloads newer DLSS libraries for a compatible game on supported Proton forks. Some builds also accept a version.',
  PROTON_USE_NTSYNC: 'Appears to request NTSync, but this exact switch is unverified. GE-Proton enables NTSync automatically when supported and documents PROTON_NO_NTSYNC to disable it.',
  PROTON_VKD3D_HEAP: 'A retired Proton-CachyOS switch for a vkd3d-proton descriptor heap path. Behavior depends on the build.',
  PROTON_ENABLE_HDR: 'A legacy HDR switch. Current GE-Proton detects HDR automatically and uses PROTON_FORCE_HDR for its Wayland override. Proton-CachyOS documents DXVK_HDR as the replacement.',
  PROTON_USE_SDL: 'Uses SDL for controller input instead of the usual input path on supported Proton builds.',
  PROTON_ENABLE_WAYLAND: 'Uses Wine’s Wayland driver so a Windows game can talk directly to your Wayland desktop. Requires a Proton build with that driver. The Steam Overlay may be unavailable or limited.',
  PROTON_FORCE_HDR: 'With supported GE-Proton builds, tells a game that an HDR display is available through Wine Wayland.',
  PROTON_FSR4_UPGRADE: 'Requests an upgrade to FSR 4 upscaling in a compatible game. Some Proton builds also accept a specific FSR version.',
  PROTON_FSR4_RDNA3_UPGRADE: 'Requests the RDNA 3 version of FSR 4 upscaling on older Proton builds that support this switch.',
  PROTON_MLFG_UPGRADE: 'Requests the machine-learning frame generation upgrade in supported games and Proton builds.',
  PROTON_FSR4_INDICATOR: 'Shows an on-screen indicator when supported FSR upscaling or frame generation is active.',
  PROTON_LOG: 'Enables Proton logging. The default log is named steam-<appid>.log and goes in your home folder.',
  PROTON_USE_WINED3D: 'Changes the Direct3D 9, 10, and 11 renderer to OpenGL-based WineD3D.',
  PROTON_NO_NTSYNC: 'Turns off NTSync, a Linux feature Proton can use to coordinate the game’s threads.',
  PROTON_NO_FSYNC: 'Turns off FSync, one of Proton’s methods for coordinating game threads.',
  PROTON_NO_ESYNC: 'Turns off ESync on older Proton versions that still use it.',
};

const environmentOptions = {
  ENABLE_LAYER_MESA_ANTI_LAG: 'Enables the installed Mesa Anti-Lag Vulkan layer when set to 1. The game must support Anti-Lag 2. In Crimson Desert, try disabling it if the game crashes with FSR frame generation enabled.',
  AMD_VULKAN_ICD: 'Selects RADV or AMDVLK through AMDVLK’s driver-switching mechanism, when present.',
  DXVK_FRAME_RATE: 'Sets a frame cap on older DXVK builds. Newer upstream uses dxvk.maxFrameRate via DXVK_CONFIG.',
  DXVK_CONFIG: 'Sets DXVK configuration options for this launch.',
  DRI_PRIME: 'Selects a GPU for Mesa OpenGL and Vulkan. Use a non-default GPU index, a PCI address, or a vendor and device ID.',
  RADV_DEBUG: 'Sets Mesa RADV debugging and troubleshooting options.',
  RADV_PERFTEST: 'Sets experimental Mesa RADV performance options. Available values depend on the Mesa version.',
  __GL_SHADER_DISK_CACHE_PATH: 'Sets a custom directory for NVIDIA’s on-disk shader cache. The path needs to be writable and visible to the game.',
  __GL_SHADER_DISK_CACHE_SIZE: 'Requests an NVIDIA shader cache size in bytes. Actual cache behavior depends on the driver and cleanup settings.',
  __GL_SHADER_DISK_CACHE_SKIP_CLEANUP: 'Asks NVIDIA to skip shader cache cleanup when set to 1. The cache may accumulate files and use more disk space.',
  GST_PLUGIN_PATH_1_0: 'Adds a directory to GStreamer’s plugin search path. Its plugins must be compatible with the game’s runtime.',
  GST_PLUGIN_FEATURE_RANK: 'Changes which GStreamer plugins are preferred. This can prioritize hardware video decoding if the decoder is available.',
  DISABLE_LSFGVK: 'Turns off the lsfg-vk Lossless Scaling frame generation layer for this launch.',
  DXVK_HDR: 'Asks DXVK to report HDR support when the game and graphics setup can use it.',
  DXVK_NO_HDR: 'Turns off DXVK HDR detection on Proton builds that support this setting.',
  DXVK_HUD: 'Chooses which DXVK stats to show in an on-screen overlay, such as FPS or shader compilation.',
  ENABLE_HDR_WSI: 'Enables an installed Vulkan HDR layer used by some graphics setups.',
  LD_PRELOAD: 'Asks Linux to load the listed libraries before the program starts.',
  LOW_LATENCY_LAYER: 'Enables the installed Korthos Vulkan layer so supported games can use its low-latency features.',
  MANGOHUD: 'Asks the installed MangoHud Vulkan layer to display performance statistics.',
  PULSE_LATENCY_MSEC: 'Sets the PulseAudio playback buffer target in milliseconds. A larger buffer may reduce crackling and increase audio delay.',
  PROTON_LOG_DIR: 'Changes where Proton saves its debug log.',
  VKD3D_SHADER_OVERRIDE: 'Points vkd3d-proton to a directory of replacement SPIR-V shaders. Matching files replace shaders by hash.',
  WINEDLLOVERRIDES: 'Changes which Windows libraries Wine loads. The letters n and b mean native Windows and Wine built-in, in the order listed.',
};

export const launchers = new Map([
  ['gamescope', 'Runs the game inside Gamescope, which can control its resolution, window, scaling, and HDR output.'],
  ['game-performance', 'Runs the game through the CachyOS performance wrapper. The wrapper must be installed.'],
  ['gamemoderun', 'Starts the game through Feral GameMode, which can apply temporary performance settings while you play.'],
  ['mangohud', 'Starts the game with the MangoHud performance overlay. MangoHud must be installed.'],
  ['env', 'Starts a program with the environment settings that follow.'],
  ['bash', 'Starts Bash, a shell that can run a command or a script.'],
  ['sh', 'Starts a shell that can run a command or a script.'],
]);

// The third entry indicates whether the flag takes a value.
function flags(entries) {
  return new Map(entries.flatMap(([names, description, takesValue = false]) =>
    names.split(' ').map(name => [name, { description, takesValue }])));
}

export const gamescopeFlags = flags([
  ['-w --nested-width', 'Sets the width in pixels that the game sees.', true],
  ['-h --nested-height', 'Sets the height in pixels that the game sees.', true],
  ['-W --output-width', 'Sets the width in pixels of the Gamescope output.', true],
  ['-H --output-height', 'Sets the height in pixels of the Gamescope output.', true],
  ['-r --nested-refresh', 'Sets the refresh rate Gamescope presents to the game.', true],
  ['-o --nested-unfocused-refresh', 'Sets the refresh rate when the Gamescope window is out of focus.', true],
  ['-F --filter', 'Chooses the filter used to resize the game image, such as FSR or nearest neighbor.', true],
  ['--sharpness --fsr-sharpness', 'Sets Gamescope upscaler sharpness as a whole number from 0 (sharpest) to 20 (softest).', true],
  ['-S --scaler', 'Chooses how the image fits the output, such as integer scaling or stretching.', true],
  ['--framerate-limit', 'Sets a Gamescope frame cap based on the display refresh rate. Gamescope may round the requested cap down.', true],
  ['-f --fullscreen', 'Opens the Gamescope window in fullscreen.'],
  ['-b --borderless', 'Opens the Gamescope window without a border.'],
  ['--force-grab-cursor', 'Forces relative mouse input. This can help if the cursor escapes the game window while aiming.'],
  ['--hdr-enabled', 'Enables Gamescope HDR output on a compatible display and graphics setup.'],
  ['--mangoapp', 'Enables the MangoApp overlay inside Gamescope. MangoApp must be installed.'],
  ['--adaptive-sync', 'Enables variable refresh rate when the display and graphics setup support it.'],
  ['--expose-wayland', 'Allows native Wayland games and other clients to connect to Gamescope.'],
]);

export const gameFlags = flags([
  ['-windowed -window', 'Requests windowed mode if the game supports this flag.'],
  ['-fullscreen', 'Requests fullscreen mode if the game supports this flag.'],
  ['-noborder', 'Requests a borderless window if the game supports this flag.'],
  ['-dx11 -d3d11', 'Requests the DirectX 11 renderer if the game supports this flag.'],
  ['-dx12 -d3d12', 'Requests the DirectX 12 renderer if the game supports this flag.'],
  ['-launcher-skip', 'Appears to request skipping the launcher. Support in Gray Zone Warfare is unverified.'],
  ['--launcher-skip', 'Skips REDlauncher in games that support this argument, such as Cyberpunk 2077.'],
  ['-skipStartScreen', 'Skips the in-game start screen in Cyberpunk 2077.'],
  ['-intro-skip', 'Appears to request skipping the intro. Support in Gray Zone Warfare is unverified.'],
  ['/WineDetectionEnabled:False', 'Appears to disable Wine detection in Crimson Desert. Support and its effect on graphics features are unverified.'],
  ['-vulkan', 'Requests the Vulkan renderer if the game supports this flag.'],
  ['-sdlaudiodriver', 'Selects an SDL audio driver in games that support this flag, such as Dota 2. The value pulse selects PulseAudio.', true],
  ['+fps_max', 'Sets the game’s FPS limit in games that support the fps_max console command.', true],
  ['+exec', 'Loads the named game configuration file in games that support the exec console command.', true],
]);

export function describeEnvironment(name, value) {
  const protonName = name === 'PROTON_USE_WAYLAND' ? 'PROTON_ENABLE_WAYLAND' : name;
  if (Object.hasOwn(protonSwitches, protonName)) {
    return value === '0' ? 'Turns off this Proton option for the launch.' : protonSwitches[protonName];
  }

  const values = value.split(',');
  switch (name) {
    case 'FSR4_MODEL':
    case 'PROTON_FSR4_MODEL': {
      if (value === 'fp8') return 'Requests the FP8 upscaling model in GE-Proton 11-16 and later. Its use depends on GPU and driver support.';
      const models = {
        int8: 'Requests the standard INT8 upscaling model.',
        int8_lite: 'Requests the INT8 Lite upscaling model. It requires amdxcffx64.dll from FSR 4.1.2 or newer.',
        int8_rdna2: 'Requests the RDNA 2 variant of the INT8 upscaling model.',
      };
      if (!Object.hasOwn(models, value)) return 'Selects an FSR 4 upscaling model in GE-Proton 11-16 and later. This value is undocumented.';
      return models[value] + ' In GE-Proton 11-16 the RDNA 3 WMMA workaround can override this request with emulated FP8. Version 11-17 suppresses that emulated capability for explicit INT8 requests. GPUs with native FP8 can still use FP8.';
    }
    case 'PROTON_USE_XALIA':
      return value === '0'
        ? 'Disables Xalia, Proton’s optional controller-friendly interface for keyboard-and-mouse menus.'
        : 'Configures Xalia, Proton’s optional controller-friendly interface for keyboard-and-mouse menus.';
    case 'PROTON_NVIDIA_LIBS':
      return value === '0'
        ? 'Disables the fork’s optional alternative NVIDIA libraries, which can provide features such as hardware PhysX.'
        : 'Requests the fork’s optional alternative NVIDIA libraries, which can provide features such as hardware PhysX.';
    case 'GST_PLUGIN_FEATURE_RANK':
      if (values.includes('vulkanh264dec:MAX') && values.includes('avdec_h264:100')) {
        return 'Gives the Vulkan H.264 decoder maximum priority and sets the software H.264 decoder to rank 100, if both are visible to GStreamer.';
      }
      return environmentOptions.GST_PLUGIN_FEATURE_RANK;
    case 'LD_PRELOAD':
      if (/(?:^|[ :/])libmimalloc\.so(?:[. :]|$)/.test(value)) {
        return 'Preloads mimalloc as a replacement memory allocator. The library must be installed and visible to the runtime.';
      }
      return environmentOptions.LD_PRELOAD;
    case 'WINEDLLOVERRIDES':
      if (value === 'dwmapi=n,b') return 'Tells Wine to try a native Windows dwmapi DLL first and fall back to Wine’s built-in version.';
      return environmentOptions.WINEDLLOVERRIDES;
    case 'MANGOHUD_CONFIG': {
      const cap = values.find(option => /^fps_limit=\d+$/.test(option.trim()))?.split('=')[1];
      if (cap === '0') return 'Sets MangoHud options for this launch. An FPS cap of 0 leaves the frame rate unlimited.';
      const base = cap ? `Asks MangoHud to cap the game at ${cap} FPS.` : 'Sets MangoHud options for this launch.';
      return values.includes('fps_limit_method=early') ? base + ' Early timing aims for smoother frame pacing.' : base;
    }
    case 'DXVK_CONFIG': {
      const cap = /(?:^|;)\s*(?:dxvk|dxgi)\.maxFrameRate\s*=\s*([1-9][0-9]*)\s*(?:;|$)/.exec(value);
      const descriptions = cap ? [`Sets the DXVK frame cap to ${cap[1]} FPS on supported builds.`] : [];
      for (const [, setting, amount] of value.matchAll(/(?:^|;)\s*dxgi\.max(Device|Shared)Memory\s*=\s*(\d+)\s*(?=;|$)/g)) {
        const memory = setting === 'Device' ? 'dedicated' : 'shared';
        descriptions.push(amount === '0'
          ? `Uses the default reported ${memory} memory.`
          : `Limits the reported ${memory} memory to ${amount} MiB. This changes what the game sees through DXGI.`);
      }
      return descriptions.join(' ') || environmentOptions.DXVK_CONFIG;
    }
    case 'DRI_PRIME':
      return value.endsWith('!')
        ? environmentOptions.DRI_PRIME + ' The trailing ! exposes only the selected GPU to Vulkan.'
        : environmentOptions.DRI_PRIME;
    case 'RADV_DEBUG':
      if (values.includes('nohiz')) return 'Disables hierarchical depth optimization in Mesa RADV. It can help diagnose rendering artifacts and may reduce performance.';
      return environmentOptions.RADV_DEBUG;
    case 'RADV_PERFTEST': {
      const descriptions = [
        values.includes('gpl') && 'gpl requested graphics pipeline libraries on older Mesa and is absent from the current RADV option parser.',
        values.includes('sam') && 'sam selects VRAM for command buffers. It does not enable Resizable BAR in hardware.',
        values.includes('nggc') && 'nggc opts into Next Generation Geometry culling on supported GPUs.',
      ].filter(Boolean);
      return descriptions.join(' ') || environmentOptions.RADV_PERFTEST;
    }
    case 'DXVK_HUD':
      if (value === 'compiler') return 'Shows when DXVK is compiling shaders in a DirectX 9–11 game.';
      return environmentOptions.DXVK_HUD;
    case 'SDL_VIDEODRIVER':
      if (value === 'wayland') return 'Asks an SDL game to use Wayland for its window. The desktop and the game’s SDL build must support it.';
      if (value === 'x11') return 'Asks an SDL game to use X11 for its window. On a Wayland desktop this usually runs through XWayland.';
      return 'Chooses how an SDL game opens its window. The available drivers depend on your system and the game.';
    // https://github.com/HansKristian-Work/vkd3d-proton#frame-rate-limit
    case 'VKD3D_FRAME_RATE':
      if (value === '0') return 'Removes the vkd3d-proton frame cap for Direct3D 12 games on supported builds.';
      if (/^[1-9][0-9]*$/.test(value)) {
        return `Asks vkd3d-proton to cap a Direct3D 12 game at ${value} FPS on supported builds.`;
      }
      return 'Controls the frame cap for Direct3D 12 games on supported vkd3d-proton builds. A positive value sets the cap in FPS; 0 removes it.';
    case 'VKD3D_CONFIG': {
      const settings = value.split(/[,;]/).map(setting => setting.trim());
      const descriptions = [
        settings.includes('dxr') && 'Forces DirectX ray tracing to be exposed even when vkd3d-proton normally considers it unsafe.',
        settings.includes('nodxr') && 'Disables DirectX ray tracing for games using vkd3d-proton.',
        settings.includes('descriptor_heap') && 'Opts into a Vulkan resource-binding path on older vkd3d-proton builds which recognize this switch.',
        settings.includes('no_staggered_submit') && 'Disables a GPU queue scheduling path. Some Unreal Engine profiles already do this.',
        settings.includes('small_vram_rebar') && 'Lowers the VRAM threshold for using CPU-accessible video memory for uploads.',
        settings.includes('no_invariant_position') && 'Turns off a shader position workaround, with effects that depend on the game and build.',
        settings.includes('no_upload_hvv') && 'Keeps DirectX 12 upload buffers out of CPU-accessible video memory, which may lower performance.',
      ].filter(Boolean);
      return descriptions.join(' ') || 'Changes settings for vkd3d-proton, which runs DirectX 12 games through Vulkan.';
    }
    case 'VKD3D_DISABLE_EXTENSIONS': {
      const extensions = value.split(/[,;]/).map(extension => extension.trim());
      const descriptions = [
        'Hides the listed Vulkan features from vkd3d-proton.',
        extensions.includes('VK_KHR_fragment_shading_rate') && 'Turns off variable-rate shading when this extension supplies it, which may reduce performance.',
        extensions.some(extension => extension === 'VK_KHR_opacity_micromap' || extension === 'VK_EXT_opacity_micromap')
          && 'Opacity micromaps are optional ray-tracing features.',
      ].filter(Boolean);
      return descriptions.join(' ');
    }
    case 'DXIL_SPIRV_CONFIG':
      return values.includes('wmma_rdna3_workaround')
        ? 'Applies the RDNA 3 shader workaround used for FSR machine-learning frame generation on some Proton builds.'
        : 'Changes how DirectX 12 shaders are translated for Vulkan.';
    default:
      return Object.hasOwn(environmentOptions, name)
        ? environmentOptions[name]
        : 'Sets an environment variable for the launch. The decoder does not recognize this variable. Its effect depends on which program reads it.';
  }
}
