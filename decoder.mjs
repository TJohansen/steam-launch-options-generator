import { describeEnvironment, gameFlags, gamescopeFlags, launchers } from './decoder-options.mjs';

const operator = /(?:[0-9]*(?:>>?|<)(?:&(?:[0-9]+|-))?|&&|\|\||[;&|()])/y;
const assignment = /^([A-Za-z_][A-Za-z0-9_]*)=/;
const optionStart = /^[+-]/;
const positiveInteger = /^0*[1-9]\d*$/;
const renderers = new Map([
  ['-dx11', 'DirectX 11'], ['-d3d11', 'DirectX 11'],
  ['-dx12', 'DirectX 12'], ['-d3d12', 'DirectX 12'],
  ['-vulkan', 'Vulkan'],
]);

function launchConflictWarnings(settings, duplicates, rendererFlags, gamescopeCap, gameCap, usesMangoHud) {
  const warnings = [...duplicates].map(name =>
    `${name} is assigned more than once. Keep one assignment so a later value does not override it.`);
  if (rendererFlags.size > 1) {
    warnings.push(`Conflicting renderer overrides: ${[...rendererFlags.values()].join(', ')}. Keep one renderer override.`);
  }

  const dxvkConfig = settings.get('DXVK_CONFIG') ?? '';
  const dxvkRates = new Map([...dxvkConfig.matchAll(/(?:^|;)\s*(dxvk|dxgi)\.maxFrameRate\s*=\s*(-?\d+)\s*(?=;|$)/g)]
    .map(([, prefix, rate]) => [prefix, rate]));
  const dxvkPrefix = dxvkRates.has('dxvk') ? 'dxvk' : 'dxgi';
  const dxvkLimiter = positiveInteger.test(dxvkRates.get(dxvkPrefix))
    && `DXVK_CONFIG (${dxvkPrefix}.maxFrameRate)`;
  const mangoConfig = settings.get('MANGOHUD_CONFIG') ?? '';
  const limiters = [
    dxvkLimiter,
    positiveInteger.test(settings.get('VKD3D_FRAME_RATE')) && 'VKD3D_FRAME_RATE',
    (usesMangoHud || settings.get('MANGOHUD') === '1')
      && /(?:^|,)\s*fps_limit\s*=\s*0*[1-9]\d*(?:\+\d+)*\s*(?=,|$)/.test(mangoConfig) && 'MANGOHUD_CONFIG (fps_limit)',
    gamescopeCap && 'Gamescope --framerate-limit',
    gameCap && '+fps_max',
  ].filter(Boolean);

  if (limiters.length > 1) {
    warnings.push(`Multiple FPS limiters are active: ${limiters.join(', ')}. Keep the limiter you want to use.`);
  } else if (limiters.length === 1 && !dxvkLimiter && positiveInteger.test(settings.get('DXVK_FRAME_RATE'))) {
    warnings.push(`DXVK_FRAME_RATE may overlap with ${limiters[0]} on older builds. DXVK 3.0 and vkd3d-proton 3.0 removed this variable. Which cap applies depends on the renderer and version the game loads.`);
  }
  return warnings;
}

function readWord(source, start) {
  let index = start;
  let value = '';
  let quote = '';
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (!quote && /[\s;&|()<>]/.test(char)) break;
    if (quote !== "'" && char === '$' && next === '{') {
      const variable = /^\$\{[A-Za-z_][A-Za-z0-9_]*\}/.exec(source.slice(index));
      if (!variable) return { index, shellExpression: true };
      value += variable[0];
      index += variable[0].length;
      continue;
    }
    if (quote !== "'" && (char === '\u0060' || (char === '$' && next === '('))) {
      return { index, shellExpression: true };
    }
    if (char === quote) {
      quote = '';
    } else if (!quote && (char === '"' || char === "'")) {
      quote = char;
    } else if (char === '\\' && quote !== "'") {
      if (next === undefined) return { index, warning: 'The launch string ends with a backslash. Add the character it should escape.' };
      if (next === '\n' || (next === '\r' && source[index + 2] === '\n')) {
        index += next === '\r' ? 3 : 2;
        continue;
      }
      if (!quote || '"\\$\u0060'.includes(next)) {
        value += next;
        index += 2;
        continue;
      }
      value += char;
    } else {
      value += char;
    }
    index++;
  }
  return quote
    ? { index, warning: 'A quoted value is missing its closing quote. Add the matching quote to decode the rest.' }
    : { index, value };
}

export function tokenize(source) {
  const tokens = [];
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index])) {
      index++;
      continue;
    }
    if (source[index] === '#') {
      const newline = source.indexOf('\n', index);
      const end = newline === -1 ? source.length : newline;
      tokens.push({ text: source.slice(index, end), kind: 'comment' });
      index = end;
      continue;
    }

    operator.lastIndex = index;
    const match = operator.exec(source);
    if (match) {
      tokens.push({ text: match[0], kind: 'operator' });
      index = operator.lastIndex;
      continue;
    }

    const word = readWord(source, index);
    if (word.warning || word.shellExpression) {
      tokens.push({ text: source.slice(index).trimEnd(), kind: word.warning ? 'incomplete' : 'expression' });
      return { tokens, warning: word.warning ?? 'This string contains a shell expansion. The remainder is shown as one part because its meaning can change at launch.' };
    }
    if (word.value || /['"]/.test(source.slice(index, word.index))) {
      tokens.push({ text: source.slice(index, word.index), value: word.value, kind: 'word' });
    }
    index = word.index;
  }
  return { tokens, warning: '' };
}

const operatorDescriptions = new Map([
  ['&&', 'Runs the next shell command only if the previous command succeeds.'],
  ['||', 'Runs the next shell command only if the previous command fails.'],
  [';', 'Separates two shell commands.'],
  ['|', 'Sends the output of one shell command to the next command as input.'],
  ['&', 'Starts the preceding shell command in the background.'],
  ['(', 'Starts a group of commands that will run in a separate shell.'],
  [')', 'Ends the group of shell commands.'],
]);

function takesNextWord(token) {
  return token?.kind === 'word' && token.value !== '%command%'
    && (!optionStart.test(token.text) || /^-\d/.test(token.text));
}

function readFlag(token, next, catalog) {
  const equal = token.value.indexOf('=');
  const name = equal === -1 ? token.value : token.value.slice(0, equal);
  const flag = catalog.get(name);
  if (!flag) return null;
  if (!flag.takesValue) return { text: token.text, description: flag.description, consume: 0 };
  if (equal !== -1 && token.value.slice(equal + 1)) {
    return { text: token.text, description: flag.description, consume: 0 };
  }
  if (equal === -1 && takesNextWord(next)) {
    return { text: token.text + ' ' + next.text, description: flag.description, consume: 1 };
  }
  return { text: token.text, description: flag.description + ' This flag expects a value.', consume: 0 };
}

export function decodeLaunchString(source) {
  const { tokens, warning } = tokenize(source);
  const parts = [];
  const warnings = warning ? [warning] : [];
  if (tokens.filter(token => token.value === '%command%').length > 1) {
    warnings.push('This string contains more than one %command% placeholder. Use one for a normal Steam launch.');
  }
  let misplacedSetting = false;
  const add = (text, description) => parts.push({ text, description });
  const settings = new Map();
  const duplicates = new Set();
  const rendererFlags = new Map();
  let gamescopeCap = false;
  let gameCap = false;
  let usesMangoHud = false;
  function finishCommand() {
    warnings.push(...launchConflictWarnings(settings, duplicates, rendererFlags, gamescopeCap, gameCap, usesMangoHud));
    settings.clear();
    duplicates.clear();
    rendererFlags.clear();
    gamescopeCap = false;
    gameCap = false;
    usesMangoHud = false;
  }
  let context = 'prefix';
  let nextIsRedirectTarget = false;
  for (let index = 0; index < tokens.length; index++) {
    const { text, value, kind } = tokens[index];
    const next = tokens[index + 1];
    if (kind === 'comment') {
      add(text, 'This is a shell comment. The shell ignores the rest of that line.');
      continue;
    }
    if (kind === 'incomplete' || kind === 'expression') {
      add(text, kind === 'incomplete'
        ? 'This part is incomplete.'
        : 'This part contains shell syntax that is expanded when the command runs.');
      continue;
    }
    if (kind === 'operator') {
      const description = operatorDescriptions.get(text);
      add(text, description ?? 'Changes where the command reads its input or sends its output.');
      nextIsRedirectTarget = !description && !/&[0-9-]+$/.test(text);
      if (description) {
        finishCommand();
        context = 'prefix';
      }
      continue;
    }
    if (nextIsRedirectTarget) {
      add(text, 'The file or destination used by the preceding redirection.');
      nextIsRedirectTarget = false;
      continue;
    }
    if (value === '%command%') {
      add(text, 'Steam replaces %command% with the game’s normal launch command.');
      context = 'game';
      continue;
    }
    if (value === '--') {
      add(text, context === 'gamescope'
        ? 'Ends the Gamescope options. The program to launch and its arguments come next.'
        : 'Marks the end of options for the preceding program if it supports this separator.');
      if (context === 'gamescope') context = 'wrapper';
      continue;
    }

    const setting = assignment.exec(text);
    if (setting && (context === 'prefix' || context === 'env')) {
      const [prefix, name] = setting;
      const settingValue = value.slice(prefix.length);
      if (settings.has(name)) duplicates.add(name);
      settings.set(name, settingValue);
      add(text, describeEnvironment(name, settingValue));
      continue;
    }
    if (context === 'shell' && /^-[cil]*c[cil]*$/.test(value) && next?.kind === 'word') {
      add(text + ' ' + next.text, 'Tells the shell to run the following text as a script. The script is shown as one argument.');
      index++;
      context = 'command';
      continue;
    }
    if (context === 'game' && value.startsWith('-ini:')) {
      add(text, 'Passes an engine configuration override to the game. The supported keys and values are game-specific.');
      continue;
    }
    if (optionStart.test(value) || (context === 'game' && gameFlags.has(value))) {
      const catalog = context === 'gamescope' ? gamescopeFlags : gameFlags;
      const flag = ['gamescope', 'game', 'prefix'].includes(context) && readFlag(tokens[index], next, catalog);
      if (flag) {
        const [name, inlineValue] = value.split('=', 2);
        const argument = inlineValue ?? (flag.consume ? next.value : '');
        if (context === 'game' && renderers.has(name)) rendererFlags.set(renderers.get(name), name);
        if (context === 'game' && name === '+fps_max') gameCap = positiveInteger.test(argument);
        if (context === 'gamescope' && name === '--framerate-limit') gamescopeCap = positiveInteger.test(argument);
        if (context === 'gamescope' && name === '--mangoapp') usesMangoHud = true;
        add(flag.text, flag.description);
        index += flag.consume;
      } else {
        add(text, context === 'gamescope'
          ? 'Passed to Gamescope. Check your Gamescope version’s help for this flag.'
          : 'Passed as an option. Its meaning depends on the game or program receiving it.');
      }
      continue;
    }

    const program = value.split('/').at(-1);
    if (['prefix', 'wrapper', 'env', 'gamescope'].includes(context) && launchers.has(program)) {
      add(text, launchers.get(program));
      if (program === 'mangohud') usesMangoHud = true;
      if (program === 'bash' || program === 'sh') context = 'shell';
      else if (program === 'gamescope' || program === 'env') context = program;
      else context = 'wrapper';
    } else if (setting && context === 'game') {
      misplacedSetting = true;
      add(text, 'Looks like an environment setting after %command%. Steam passes it to the game as an argument here.');
    } else if (setting && (context === 'wrapper' || context === 'gamescope')) {
      add(text, 'Looks like an environment setting in an argument position. Put it before the launcher or after env to set it for the command.');
    } else if (context === 'prefix' || context === 'env' || context === 'wrapper') {
      add(text, 'An unrecognized command or launcher. Check where it came from before using it.');
      context = 'command';
    } else {
      add(text, 'Passed as an argument. Its meaning depends on the game or program receiving it.');
    }
  }
  finishCommand();
  if (misplacedSetting) {
    warnings.push('An environment setting appears after %command%. Move it before the launcher if it should configure the game’s environment.');
  }
  return { parts, warning: warnings.join(' ') };
}
