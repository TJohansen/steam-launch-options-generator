import { tokenize } from './decoder.mjs';
import { generateLaunchString, isPositiveInteger } from './generator.mjs';

const switches = new Map(Object.entries({
  PROTON_FSR4_UPGRADE: 'fsr',
  PROTON_DLSS_UPGRADE: 'dlssUpgrade',
  PROTON_MLFG_UPGRADE: 'mlfg',
  PROTON_FSR4_INDICATOR: 'indicator',
  PROTON_ENABLE_WAYLAND: 'protonWayland',
  PROTON_FORCE_HDR: 'forceHdr',
  DXVK_HDR: 'legacyDxvkHdr',
  PROTON_LOG: 'protonLog',
  RADV_DEBUG: 'disableRadvHiz',
  ENABLE_LAYER_MESA_ANTI_LAG: 'mesaAntiLag',
  DXVK_HUD: 'dxvkCompiler',
  PROTON_USE_SDL: 'protonSdl',
  PROTON_USE_XALIA: 'disableXalia',
  PROTON_NO_NTSYNC: 'noNtsync',
  PROTON_NO_FSYNC: 'noFsync',
  DISABLE_LSFGVK: 'disableLsfg',
  DXIL_SPIRV_CONFIG: 'rdna3Mlfg',
  VKD3D_DISABLE_EXTENSIONS: 'noMicromaps',
}));
const switchValues = {
  RADV_DEBUG: 'nohiz',
  DXVK_HUD: 'compiler',
  PROTON_USE_XALIA: '0',
  DXIL_SPIRV_CONFIG: 'wmma_rdna3_workaround',
  VKD3D_DISABLE_EXTENSIONS: 'VK_KHR_opacity_micromap,VK_EXT_opacity_micromap',
};
const memoryFields = new Map([
  ['dxgi.maxDeviceMemory', 'deviceMemory'],
  ['dxgi.maxSharedMemory', 'sharedMemory'],
]);
const gamescopeFields = new Map([
  ['-w', 'gameWidth'], ['-h', 'gameHeight'],
  ['-W', 'outputWidth'], ['-H', 'outputHeight'],
  ['-f', 'fullscreen'], ['--force-grab-cursor', 'grabCursor'], ['--hdr-enabled', 'hdr'],
]);
const rendererFlags = new Map([
  ['-dx11', 'dx11'], ['-dx12', 'dx12'], ['-vulkan', 'vulkan'],
]);
const assignmentName = token => /^([A-Za-z_][A-Za-z0-9_]*)=/.exec(token.text)?.[1];
const tokenText = tokens => tokens.map(token => token.text).join(' ');

function readWrappers(tokens) {
  const options = {};
  const values = tokens.map(token => token.value);
  let index = 0;
  if (values[index] === 'gamescope') {
    options.gamescope = {};
    index++;
    while (index < values.length && values[index] !== '--') {
      const flag = values[index++];
      if (flag === '--mangoapp') {
        options.mangohud = true;
        continue;
      }
      const field = gamescopeFields.get(flag);
      if (!field) return null;
      options.gamescope[field] = /^-[whWH]$/.test(flag) ? values[index++] : true;
    }
    if (values[index++] !== '--') return null;
  }
  if (values[index] === 'game-performance') {
    options.performance = true;
    index++;
  } else if (values[index] === 'gamemoderun') {
    options.gamemode = true;
    index++;
  }
  if (!options.gamescope && values[index] === 'mangohud') {
    options.mangohud = true;
    index++;
  }
  if (index !== values.length) return null;

  // The generated wrapper must have the same options in the same order.
  // Leave custom options and wrapper layouts intact in the manual field.
  const { command, error } = generateLaunchString(options);
  if (error || command !== [...values, '%command%'].join(' ')) return null;
  return options;
}

function readDxvkConfig(value) {
  const options = {};
  for (const entry of value.split(';')) {
    const [key, amount, extra] = entry.split('=').map(part => part.trim());
    if (!isPositiveInteger(amount ?? '') || extra !== undefined) return null;
    const field = memoryFields.get(key);
    if (field && !Object.hasOwn(options, field)) options[field] = amount;
    else if (key === 'dxvk.maxFrameRate' && !options.fpsLimiter) {
      options.fpsLimiter = 'dxvk';
      options.fpsCap = amount;
    } else return null;
  }
  return options;
}

function readEnvironment(name, value, wrappers) {
  switch (name) {
    case 'SDL_VIDEODRIVER':
      return ['x11', 'wayland'].includes(value) ? { sdlVideo: value } : null;
    case 'PULSE_LATENCY_MSEC':
      return isPositiveInteger(value) ? { pulseLatency: value } : null;
    case 'VKD3D_FRAME_RATE':
      return isPositiveInteger(value) ? { fpsLimiter: 'vkd3d', fpsCap: value } : null;
    case 'DXVK_CONFIG':
      return readDxvkConfig(value);
    case 'MANGOHUD_CONFIG': {
      const match = /^fps_limit=([1-9]\d*),fps_limit_method=early$/.exec(value);
      return wrappers?.mangohud && !wrappers.gamescope && match && isPositiveInteger(match[1])
        ? { fpsLimiter: 'mangohud', fpsCap: match[1] } : null;
    }
    case 'VKD3D_CONFIG': {
      const values = value.split(',');
      if (new Set(values).size !== values.length || values.some(flag => !['nodxr', 'no_upload_hvv'].includes(flag))) return null;
      return Object.fromEntries(values.map(flag => [flag === 'nodxr' ? 'noDxr' : 'noUploadHvv', true]));
    }
    default: {
      const field = switches.get(name);
      return field && value === (switchValues[name] ?? '1') ? { [field]: true } : null;
    }
  }
}

export function previewLaunchImport(source, canUseOption = () => true) {
  const { tokens, warning } = tokenize(source);
  const placeholder = tokens.findIndex(token => token.text === '%command%');
  if (placeholder < 0 || tokens.filter(token => token.text === '%command%').length !== 1) {
    return { error: 'Include exactly one standalone %command% to import a Steam launch string.' };
  }
  if (warning || /[\r\n]/.test(source) || tokens.some(token =>
    token.kind !== 'word' || (token.text !== '%command%' && token.text.includes('%command%')))) {
    return { error: 'This string uses shell syntax or multiple lines that the generator cannot preserve. You can still review it in the decoder.' };
  }

  const prefix = tokens.slice(0, placeholder);
  const suffix = tokens.slice(placeholder + 1);
  const firstWrapper = prefix.findIndex(token => !assignmentName(token));
  const assignments = firstWrapper === -1 ? prefix : prefix.slice(0, firstWrapper);
  const wrapperTokens = prefix.slice(assignments.length);
  const wrappers = readWrappers(wrapperTokens);
  const options = { ...wrappers };
  const converted = [];
  const manualPrefix = [];
  const candidateAssignments = [];
  const names = new Set();
  const duplicates = new Set();
  for (const token of assignments) {
    const name = assignmentName(token);
    if (names.has(name)) duplicates.add(name);
    names.add(name);
  }
  // Expansion may depend on the original order of assignments.
  const hasExpansion = assignments.some(token => /[$`~\\]/.test(token.text));

  for (const token of assignments) {
    const name = assignmentName(token);
    const mapped = hasExpansion || duplicates.has(name)
      ? null : readEnvironment(name, token.value.slice(name.length + 1), wrappers);
    candidateAssignments.push({
      token, mapped: mapped && Object.keys(mapped).every(canUseOption) ? mapped : null,
    });
  }

  const available = new Set(candidateAssignments.flatMap(({ mapped }) => Object.keys(mapped ?? {})));
  for (const { token, mapped } of candidateAssignments) {
    if (!mapped || Object.keys(mapped).some(field => Object.hasOwn(options, field))
        || (mapped.forceHdr && (!available.has('protonWayland') || wrappers?.gamescope))
        || (mapped.rdna3Mlfg && !available.has('mlfg'))) {
      manualPrefix.push(token);
      continue;
    }
    Object.assign(options, mapped);
    converted.push(token.text);
  }

  if (wrappers && wrapperTokens.length) converted.push(tokenText(wrapperTokens));
  else manualPrefix.push(...wrapperTokens);

  // Only move options at the start of the game's arguments so custom argument
  // order is preserved. The generator always emits the renderer before Dota audio.
  const renderer = wrappers && rendererFlags.get(suffix[0]?.value);
  if (renderer) {
    options.renderer = renderer;
    converted.push(suffix.shift().text);
  }
  if (wrappers && suffix[0]?.value === '-sdlaudiodriver' && suffix[1]?.value === 'pulse') {
    options.dotaPulse = true;
    converted.push(tokenText(suffix.splice(0, 2)));
  }

  const before = tokenText(manualPrefix);
  const after = tokenText(suffix);
  const placement = before && after ? 'both' : before ? 'before' : after ? 'after' : '';
  Object.assign(options, { placement, manual: before || after, manualAfter: placement === 'both' ? after : '' });
  const { command, error } = generateLaunchString(options);
  return { options, converted, before, after, command, error };
}
