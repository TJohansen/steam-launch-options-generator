export function isPositiveInteger(value) {
  return /^[1-9][0-9]*$/.test(value) && Number(value) <= 2147483647;
}

export function generateLaunchString({
  performance = false, gamemode = false, fsr = false, mlfg = false, indicator = false,
  rdna3Mlfg = false, protonWayland = false, forceHdr = false, legacyDxvkHdr = false,
  mangohud = false, fpsCap = '', fpsLimiter = mangohud ? 'mangohud' : '', gamescope = null, protonLog = false, disableLsfg = false,
  sdlVideo = '', dotaPulse = false, noDxr = false, noMicromaps = false,
  dxvkCompiler = false, protonSdl = false, noNtsync = false, noFsync = false, noUploadHvv = false,
  dlssUpgrade = false, disableXalia = false, disableRadvHiz = false, mesaAntiLag = false,
  pulseLatency = '', deviceMemory = '', sharedMemory = '', renderer = '',
  manual = '', placement = 'before', manualAfter = '',
} = {}) {
  const extraArgs = placement === 'both' ? manualAfter.trim() : '';
  if (manual.includes('%command%') || extraArgs.includes('%command%')) {
    return { command: '', error: 'Remove %command% from Manual flags. The generator adds it automatically.' };
  }

  const flags = manual.trim();
  if (flags && !['before', 'after', 'both'].includes(placement)) {
    return { command: '', error: 'Choose where to place your manual flags.' };
  }

  const useDxvkCap = fpsLimiter === 'dxvk';
  const useVkd3dCap = fpsLimiter === 'vkd3d';
  const useMangoCap = fpsLimiter === 'mangohud' && mangohud && !gamescope;
  const cap = useDxvkCap || useVkd3dCap || useMangoCap ? String(fpsCap).trim() : '';
  if (cap && !isPositiveInteger(cap)) {
    return { command: '', error: 'Enter a positive whole number for the FPS cap, or leave it blank.' };
  }

  const audioBuffer = String(pulseLatency).trim();
  if (audioBuffer && !isPositiveInteger(audioBuffer)) {
    return { command: '', error: 'Enter a positive whole number for the PulseAudio buffer, or leave it blank.' };
  }

  const dxvkSettings = [];
  if (cap && useDxvkCap) dxvkSettings.push(`dxvk.maxFrameRate = ${cap}`);
  for (const [value, setting, label] of [
    [deviceMemory, 'dxgi.maxDeviceMemory', 'reported dedicated memory'],
    [sharedMemory, 'dxgi.maxSharedMemory', 'reported shared memory'],
  ]) {
    const memory = String(value).trim();
    if (!memory) continue;
    if (!isPositiveInteger(memory)) {
      return { command: '', error: `Enter a positive whole number for ${label}, or leave it blank.` };
    }
    dxvkSettings.push(`${setting} = ${memory}`);
  }

  const gamescopeArgs = [];
  if (gamescope) {
    gamescopeArgs.push('gamescope');
    for (const [label, width, height, widthFlag, heightFlag] of [
      ['game', gamescope.gameWidth, gamescope.gameHeight, '-w', '-h'],
      ['output', gamescope.outputWidth, gamescope.outputHeight, '-W', '-H'],
    ]) {
      const dimensions = [width, height].map(value => String(value ?? '').trim());
      if (!dimensions.some(Boolean)) continue;
      if (!dimensions.every(isPositiveInteger)) {
        return { command: '', error: `Enter both Gamescope ${label} dimensions as positive whole numbers, or leave both blank.` };
      }
      gamescopeArgs.push(widthFlag, dimensions[0], heightFlag, dimensions[1]);
    }
    if (gamescope.fullscreen) gamescopeArgs.push('-f');
    if (gamescope.grabCursor) gamescopeArgs.push('--force-grab-cursor');
    if (gamescope.hdr) gamescopeArgs.push('--hdr-enabled');
    if (mangohud) gamescopeArgs.push('--mangoapp');
    gamescopeArgs.push('--');
  }

  const vkd3dConfig = [noDxr && 'nodxr', noUploadHvv && 'no_upload_hvv'].filter(Boolean).join(',');
  const parts = [
    fsr && 'PROTON_FSR4_UPGRADE=1',
    dlssUpgrade && 'PROTON_DLSS_UPGRADE=1',
    mlfg && 'PROTON_MLFG_UPGRADE=1',
    indicator && 'PROTON_FSR4_INDICATOR=1',
    mlfg && rdna3Mlfg && 'DXIL_SPIRV_CONFIG=wmma_rdna3_workaround',
    protonWayland && 'PROTON_ENABLE_WAYLAND=1',
    protonWayland && forceHdr && !gamescope && 'PROTON_FORCE_HDR=1',
    legacyDxvkHdr && 'DXVK_HDR=1',
    dxvkSettings.length && `DXVK_CONFIG="${dxvkSettings.join('; ')}"`,
    cap && useVkd3dCap && `VKD3D_FRAME_RATE=${cap}`,
    cap && useMangoCap && `MANGOHUD_CONFIG=fps_limit=${cap},fps_limit_method=early`,
    audioBuffer && `PULSE_LATENCY_MSEC=${audioBuffer}`,
    disableRadvHiz && 'RADV_DEBUG=nohiz',
    mesaAntiLag && 'ENABLE_LAYER_MESA_ANTI_LAG=1',
    protonLog && 'PROTON_LOG=1',
    dxvkCompiler && 'DXVK_HUD=compiler',
    protonSdl && 'PROTON_USE_SDL=1',
    disableXalia && 'PROTON_USE_XALIA=0',
    noNtsync && 'PROTON_NO_NTSYNC=1',
    noFsync && 'PROTON_NO_FSYNC=1',
    disableLsfg && 'DISABLE_LSFGVK=1',
    ['x11', 'wayland'].includes(sdlVideo) && `SDL_VIDEODRIVER=${sdlVideo}`,
    vkd3dConfig && `VKD3D_CONFIG=${vkd3dConfig}`,
    noMicromaps && 'VKD3D_DISABLE_EXTENSIONS=VK_KHR_opacity_micromap,VK_EXT_opacity_micromap',
    (placement === 'before' || placement === 'both') && flags,
    ...gamescopeArgs,
    gamemode ? 'gamemoderun' : performance && 'game-performance',
    mangohud && !gamescope && 'mangohud',
    '%command%',
    ['dx11', 'dx12', 'vulkan'].includes(renderer) && `-${renderer}`,
    dotaPulse && '-sdlaudiodriver pulse',
    placement === 'after' && flags,
    extraArgs,
  ];

  return { command: parts.filter(Boolean).join(' '), error: '' };
}
