import { decodeLaunchString } from './decoder.mjs';

const generator = document.querySelector('#generator');
const decoder = document.querySelector('#decoder');
const showGenerator = document.querySelector('#show-generator');
const showDecoder = document.querySelector('#show-decoder');
const input = document.querySelector('#decoder-input');
const clear = document.querySelector('#decoder-clear');
const empty = document.querySelector('#decoder-empty');
const warning = document.querySelector('#decoder-warning');
const status = document.querySelector('#decoder-status');
const results = document.querySelector('#decoder-results');

function selectTool(showBreakdown) {
  generator.hidden = showBreakdown;
  decoder.hidden = !showBreakdown;
  showGenerator.setAttribute('aria-pressed', String(!showBreakdown));
  showDecoder.setAttribute('aria-pressed', String(showBreakdown));
}

function render() {
  const { parts, warning: message } = decodeLaunchString(input.value);
  const items = document.createDocumentFragment();
  for (const { text, description } of parts) {
    const item = document.createElement('li');
    const code = document.createElement('code');
    const explanation = document.createElement('p');
    code.textContent = text;
    explanation.textContent = description;
    item.append(code, explanation);
    items.append(item);
  }
  results.replaceChildren(items);
  results.hidden = parts.length === 0;
  empty.hidden = parts.length > 0;
  clear.disabled = !input.value;
  warning.hidden = !message;
  warning.textContent = message;
  status.textContent = parts.length ? `Decoded ${parts.length} ${parts.length === 1 ? 'part' : 'parts'}.` : '';
}

showGenerator.addEventListener('click', () => selectTool(false));
showDecoder.addEventListener('click', () => selectTool(true));
input.addEventListener('input', render);
document.querySelector('#decoder-example').addEventListener('click', () => {
  input.value = 'PROTON_LOG=1 gamescope -w 1920 -h 1080 -f -- gamemoderun %command% -windowed';
  input.focus();
  render();
});
clear.addEventListener('click', () => {
  input.value = '';
  input.focus();
  render();
});
render();
