import { decodeLaunchString } from './decoder.mjs';
import { applyLaunchImport, canImportOption } from './app.js';
import { previewLaunchImport } from './launch-import.mjs';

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
const importButton = document.querySelector('#decoder-import');
const importPreview = document.querySelector('#import-preview');
const importError = document.querySelector('#import-error');
const importDetails = document.querySelector('#import-details');
let pendingImport = null;

function closeImportPreview() {
  pendingImport = null;
  importPreview.hidden = true;
  importButton.setAttribute('aria-expanded', 'false');
}

function selectTool(showBreakdown) {
  generator.hidden = showBreakdown;
  decoder.hidden = !showBreakdown;
  showGenerator.setAttribute('aria-pressed', String(!showBreakdown));
  showDecoder.setAttribute('aria-pressed', String(showBreakdown));
  if (!showBreakdown) closeImportPreview();
}

function render() {
  closeImportPreview();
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
  importButton.disabled = !input.value.trim();
  warning.hidden = !message;
  warning.textContent = message;
  status.textContent = parts.length ? `Decoded ${parts.length} ${parts.length === 1 ? 'part' : 'parts'}.` : '';
}

showGenerator.addEventListener('click', () => selectTool(false));
showDecoder.addEventListener('click', () => selectTool(true));
input.addEventListener('input', render);
importButton.addEventListener('click', () => {
  const { options, error, converted, before, after, command } = previewLaunchImport(input.value, canImportOption);
  pendingImport = error ? null : options;
  importError.textContent = error;
  importError.hidden = !error;
  importDetails.hidden = Boolean(error);
  if (!error) {
    for (const [field, value] of [['converted', converted.join('\n')], ['before', before], ['after', after]]) {
      document.querySelector('#import-' + field).textContent = value;
      document.querySelector('#import-' + field + '-row').hidden = !value;
    }
    document.querySelector('#import-command').textContent = command;
  }
  importPreview.hidden = false;
  importButton.setAttribute('aria-expanded', 'true');
  document.querySelector('#import-title').focus();
});
document.querySelector('#apply-import').addEventListener('click', () => {
  if (!pendingImport) return;
  const options = pendingImport;
  selectTool(false);
  applyLaunchImport(options);
});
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
