import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLaunchString } from '../decoder.mjs';
import { generateLaunchString } from '../generator.mjs';
import { previewLaunchImport } from '../launch-import.mjs';

test('the default launch string has exactly one Steam placeholder', () => {
  assert.deepEqual(generateLaunchString(), { command: '%command%', error: '' });
});

test('manual assignments stay ahead of wrappers and preserve quoting', () => {
  const result = generateLaunchString({
    manual: 'EXAMPLE_LABEL="Two words"',
    performance: true,
    mangohud: true,
  });
  assert.deepEqual(result, {
    command: 'EXAMPLE_LABEL="Two words" game-performance mangohud %command%',
    error: '',
  });
});

test('manual game arguments go after the placeholder and built-in game flags', () => {
  const result = generateLaunchString({ dotaPulse: true, placement: 'after', manual: '+exec "example config.cfg"' });
  assert.deepEqual(result, {
    command: '%command% -sdlaudiodriver pulse +exec "example config.cfg"',
    error: '',
  });
});

test('Gamescope uses MangoApp and wraps the selected performance command', () => {
  const result = generateLaunchString({
    gamescope: { gameWidth: '1920', gameHeight: '1080', outputWidth: '2560', outputHeight: '1440', fullscreen: true },
    performance: true,
    mangohud: true,
    fpsCap: '60',
    protonLog: true,
  });
  assert.deepEqual(result, {
    command: 'PROTON_LOG=1 gamescope -w 1920 -h 1080 -W 2560 -H 1440 -f --mangoapp -- game-performance %command%',
    error: '',
  });
});

test('manual input cannot inject an extra Steam placeholder', () => {
  for (const placement of ['before', 'after']) {
    const { command, error } = generateLaunchString({ manual: 'gamemoderun %command%', placement });
    assert.equal(command, '');
    assert.match(error, /Remove %command%/);
  }
});

test('the generator rejects incomplete dimensions and invalid active frame caps', () => {
  const dimensions = generateLaunchString({ gamescope: { gameWidth: '1920' } });
  assert.equal(dimensions.command, '');
  assert.match(dimensions.error, /both Gamescope game dimensions/);

  for (const fpsCap of ['0', '-1', '60.5', '2147483648']) {
    const result = generateLaunchString({ fpsLimiter: 'dxvk', fpsCap });
    assert.equal(result.command, '');
    assert.match(result.error, /positive whole number/);
  }
});

test('the decoder groups quoted assignment values and option arguments', () => {
  const { command } = generateLaunchString({
    fpsLimiter: 'dxvk',
    fpsCap: '60',
    gamescope: { gameWidth: '1920', gameHeight: '1080' },
    placement: 'after',
    manual: '+exec "example config.cfg"',
  });
  const { parts, warning } = decodeLaunchString(command);
  assert.equal(warning, '');
  assert.deepEqual(parts.map(({ text }) => text), [
    'DXVK_CONFIG="dxvk.maxFrameRate = 60"',
    'gamescope',
    '-w 1920',
    '-h 1080',
    '--',
    '%command%',
    '+exec "example config.cfg"',
  ]);
  assert.match(parts[0].description, /60 FPS/);
  assert.match(parts.at(-1).description, /configuration file/);
});

test('the decoder warns about duplicate placeholders and misplaced assignments', () => {
  const { parts, warning } = decodeLaunchString('%command% PROTON_LOG=1 %command%');
  assert.match(warning, /more than one %command%/);
  assert.match(warning, /environment setting appears after %command%/);
  assert.match(parts[1].description, /as an argument/);
});

test('a Gamescope option missing its value does not consume the Steam placeholder', () => {
  const { parts } = decodeLaunchString('gamescope -w %command%');
  assert.deepEqual(parts.map(({ text }) => text), ['gamescope', '-w', '%command%']);
  assert.match(parts[1].description, /expects a value/);
});

test('the decoder preserves partial output and reports an unterminated quote', () => {
  const { parts, warning } = decodeLaunchString('PROTON_LOG=1 %command% +exec "example config.cfg');
  assert.deepEqual(parts.map(({ text }) => text), [
    'PROTON_LOG=1', '%command%', '+exec', '"example config.cfg',
  ]);
  assert.match(warning, /missing its closing quote/);
});

test('the decoder distinguishes the vkd3d-proton D3D12 limit from uncapping', () => {
  const cap = decodeLaunchString('VKD3D_FRAME_RATE=60 %command%');
  assert.equal(cap.warning, '');
  assert.equal(cap.parts[0].text, 'VKD3D_FRAME_RATE=60');
  assert.match(cap.parts[0].description, /Direct3D 12 game at 60 FPS/);
  const uncapped = decodeLaunchString('VKD3D_FRAME_RATE=0 %command%');
  assert.match(uncapped.parts[0].description, /Removes the vkd3d-proton frame cap/);
  const unknown = decodeLaunchString('VKD3D_FRAME_RATE=example %command%');
  assert.match(unknown.parts[0].description, /positive value sets the cap in FPS/);
  assert.doesNotMatch(unknown.parts[0].description, /example FPS/);
});

test('the generator combines DXGI memory settings with the selected frame limiter', () => {
  const options = { fpsCap: '60', deviceMemory: ' 8192 ', sharedMemory: '1024', pulseLatency: '90', renderer: 'dx12', gamemode: true };
  const dxvk = generateLaunchString({ ...options, fpsLimiter: 'dxvk' });
  assert.deepEqual(dxvk, {
    command: 'DXVK_CONFIG="dxvk.maxFrameRate = 60; dxgi.maxDeviceMemory = 8192; dxgi.maxSharedMemory = 1024" PULSE_LATENCY_MSEC=90 gamemoderun %command% -dx12',
    error: '',
  });
  const vkd3d = generateLaunchString({ ...options, fpsLimiter: 'vkd3d', mangohud: true });
  assert.deepEqual(vkd3d, {
    command: 'DXVK_CONFIG="dxgi.maxDeviceMemory = 8192; dxgi.maxSharedMemory = 1024" VKD3D_FRAME_RATE=60 PULSE_LATENCY_MSEC=90 gamemoderun mangohud %command% -dx12',
    error: '',
  });
  const { parts, warning } = decodeLaunchString(dxvk.command);
  assert.equal(warning, '');
  assert.match(parts[0].description, /60 FPS.*reported dedicated memory to 8192 MiB.*reported shared memory to 1024 MiB/);
  assert.match(parts[1].description, /PulseAudio playback buffer/);
});

test('the generator rejects invalid troubleshooting inputs', () => {
  for (const options of [
    { fpsLimiter: 'vkd3d', fpsCap: '0' },
    { pulseLatency: '-5' },
    { deviceMemory: '2048; malformed' },
    { sharedMemory: '1.5' },
  ]) {
    const result = generateLaunchString(options);
    assert.equal(result.command, '');
    assert.match(result.error, /positive whole number/);
  }
  assert.equal(generateLaunchString({ renderer: 'unsupported' }).command, '%command%');
});

test('the decoder explains launcher skips, Mesa GPU selection, and graphics options', () => {
  const command = 'DRI_PRIME=1002:7550! VKD3D_SHADER_OVERRIDE="/example shaders" gamescope --sharpness 2 --fsr-sharpness=4 -- %command% --launcher-skip -skipStartScreen';
  const { parts, warning } = decodeLaunchString(command);
  assert.equal(warning, '');
  assert.match(parts[0].description, /only the selected GPU to Vulkan/);
  assert.match(parts[1].description, /replacement SPIR-V shaders/);
  assert.equal(parts[3].text, '--sharpness 2');
  assert.match(parts[3].description, /upscaler sharpness/);
  assert.match(parts[4].description, /upscaler sharpness/);
  assert.match(parts.at(-2).description, /Skips REDlauncher/);
  assert.match(parts.at(-1).description, /Skips the in-game start screen/);
});

test('conflict warnings identify duplicate assignments and conflicting renderer flags', () => {
  const { command } = generateLaunchString({ deviceMemory: '8192', manual: 'DXVK_CONFIG="dxgi.maxSharedMemory = 1024" PROTON_LOG=1 PROTON_LOG=0' });
  const duplicate = decodeLaunchString(command);
  assert.match(duplicate.warning, /DXVK_CONFIG is assigned more than once/);
  assert.match(duplicate.warning, /PROTON_LOG is assigned more than once/);

  const renderers = decodeLaunchString(generateLaunchString({ renderer: 'dx12', placement: 'after', manual: '-d3d11' }).command);
  assert.match(renderers.warning, /Conflicting renderer overrides: -dx12, -d3d11/);
  assert.equal(decodeLaunchString('%command% -dx12 -d3d12').warning, '');
});

test('conflict warnings identify competing active FPS limiters', () => {
  const { command } = generateLaunchString({
    fpsLimiter: 'vkd3d',
    fpsCap: '60',
    manual: 'DXVK_CONFIG="dxgi.maxSharedMemory = 1024; dxgi.maxFrameRate = 45" MANGOHUD_CONFIG=fps_limit=50',
    mangohud: true,
  });
  const { warning } = decodeLaunchString(command);
  assert.match(warning, /Multiple FPS limiters.*DXVK_CONFIG.*VKD3D_FRAME_RATE.*MANGOHUD_CONFIG/);
  assert.match(decodeLaunchString('gamescope --framerate-limit=45 -- %command% +fps_max 60').warning, /Gamescope --framerate-limit.*\+fps_max/);
  assert.equal(decodeLaunchString('VKD3D_FRAME_RATE=0 MANGOHUD_CONFIG=fps_limit=60 %command% +fps_max 0').warning, '');
  assert.equal(decodeLaunchString('VKD3D_FRAME_RATE=60 DXVK_CONFIG="dxgi.maxSharedMemory=1024" %command% +fps_max 0').warning, '');
});

test('legacy DXVK frame caps produce only version-dependent overlap warnings', () => {
  const legacy = 'DXVK_FRAME_RATE=60';
  const vkd3d = 'VKD3D_FRAME_RATE=72';
  const mango = 'MANGOHUD_CONFIG=fps_limit=48 mangohud';
  const warning = flags => decodeLaunchString(`${flags} %command%`).warning;
  for (const other of [vkd3d, mango]) {
    assert.match(warning(`${legacy} ${other}`), /DXVK_FRAME_RATE may overlap.*older builds.*renderer and version/);
    assert.doesNotMatch(warning(`${legacy} ${other}`), /limiters are active/);
  }
  for (const flags of [legacy, `DXVK_FRAME_RATE=0 ${vkd3d}`, `${legacy} MANGOHUD_CONFIG=fps_limit=48`, `${legacy} DXVK_CONFIG=dxgi.maxFrameRate=48`]) {
    assert.equal(warning(flags), '');
  }
  assert.equal(warning(`${legacy} ${vkd3d} ${mango}`), warning(`${vkd3d} ${mango}`));
  assert.match(warning(`${vkd3d} ${mango}`), /Multiple FPS limiters are active/);
  const imported = previewLaunchImport(`${legacy} ${vkd3d} %command%`);
  assert.equal(imported.before, legacy);
  assert.equal(imported.command, `${vkd3d} ${legacy} %command%`);
});

test('conflict warnings distinguish quoted text, command boundaries, and flag positions', () => {
  const command = 'TAG=first sh -c "TAG=second -dx11 -vulkan" && TAG=second gamescope -r 60 -- %command% -dx12 +exec "-vulkan.cfg"';
  assert.equal(decodeLaunchString(command).warning, '');
  assert.equal(decodeLaunchString('PROTON_LOG=1 %command% PROTON_LOG=0').warning.includes('assigned more than once'), false);
});

test('an import round-trips supported flags and keeps custom flags on both sides', () => {
  const { command } = generateLaunchString({
    protonLog: true, noDxr: true, gamemode: true, mangohud: true,
    fpsLimiter: 'dxvk', fpsCap: '60', deviceMemory: '8192',
    gamescope: { gameWidth: '1920', gameHeight: '1080', fullscreen: true },
    renderer: 'dx12', dotaPulse: true, placement: 'both',
    manual: 'EXAMPLE="two words"', manualAfter: '+exec "example config.cfg"',
  });
  const imported = previewLaunchImport(command);
  assert.equal(imported.error, '');
  assert.equal(imported.command, command);
  assert.equal(imported.before, 'EXAMPLE="two words"');
  assert.equal(imported.after, '+exec "example config.cfg"');
  assert.equal(imported.options.fpsCap, '60');
  assert.equal(imported.options.gamescope.gameWidth, '1920');
  assert.equal(imported.options.renderer, 'dx12');
  assert.ok(imported.options.dotaPulse);
});

test('an import keeps incompatible flags, duplicate assignments, and custom wrappers as written', () => {
  const command = 'PROTON_ENABLE_WAYLAND=1 PROTON_LOG=1 PROTON_LOG=0 gamescope --sharpness 4 -- %command% -d3d12';
  const imported = previewLaunchImport(command, field => field !== 'protonWayland');
  assert.equal(imported.command, command);
  assert.deepEqual(imported.converted, []);
  assert.equal(imported.before, command.split(' %command% ')[0]);
  assert.equal(imported.after, '-d3d12');
  assert.equal(previewLaunchImport('PROTON_FORCE_HDR=1 %command%').before, 'PROTON_FORCE_HDR=1');
  const expanded = 'PREFIX="$HOME/custom path" PROTON_LOG=1 %command%';
  assert.equal(previewLaunchImport(expanded).before, 'PREFIX="$HOME/custom path" PROTON_LOG=1');
});

test('an import requires one placeholder and refuses unsupported shell layouts', () => {
  for (const command of ['-dx12', '%command% %command%', 'echo x && %command%', 'TEST="unfinished %command%', '%command%\n-windowed']) {
    assert.ok(previewLaunchImport(command).error);
  }
});

test('MangoHud conflict warnings use the first cap in a switchable list', () => {
  for (const [value, activation, warns] of [
    ['60+30+0', 'mangohud', true],
    ['60+0', 'MANGOHUD=1', true],
    ['0+60+30', 'mangohud', false],
    ['0', 'mangohud', false],
    ['60+30+0', '', false],
    ['60++30', 'mangohud', false],
    ['60+30x', 'mangohud', false],
    ['60+', 'mangohud', false],
  ]) {
    const command = `MANGOHUD_CONFIG=fps_limit=${value} VKD3D_FRAME_RATE=72 ${activation} %command%`;
    const { warning } = decodeLaunchString(command);
    if (warns) assert.match(warning, /Multiple FPS limiters.*VKD3D_FRAME_RATE.*MANGOHUD_CONFIG/, command);
    else assert.equal(warning, '', command);
  }
});

for (const name of ['FSR4_MODEL', 'PROTON_FSR4_MODEL']) {
  for (const [value, expected] of [
    ['fp8', /Requests the FP8 upscaling model/],
    ['int8', /standard INT8 upscaling model/],
    ['int8_lite', /INT8 Lite.*amdxcffx64\.dll from FSR 4\.1\.2 or newer/],
    ['int8_rdna2', /RDNA 2 variant/],
    ['INT8', /value is undocumented/],
    ['example', /value is undocumented/],
  ]) {
    test(`the decoder describes ${name}=${value}`, () => {
      const assignment = `${name}=${value}`;
      const { parts, warning } = decodeLaunchString(`${assignment} %command%`);
      assert.equal(warning, '');
      assert.equal(parts[0].text, assignment);
      assert.match(parts[0].description, expected);
      if (value.startsWith('int8')) {
        assert.match(parts[0].description, /11-16.*RDNA 3 WMMA.*emulated FP8/);
        assert.match(parts[0].description, /11-17.*explicit INT8.*native FP8/);
      }
    });
  }
}
