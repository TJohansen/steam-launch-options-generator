import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLaunchString } from '../decoder.mjs';
import { generateLaunchString } from '../generator.mjs';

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
