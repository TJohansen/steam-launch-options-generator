import { generations, getDisplayCompatibility, getDlssCompatibility, getFsrCompatibility, getProtonDocs } from './profile.mjs';
import { generateLaunchString } from './generator.mjs';

const form = document.querySelector('#options');
const preview = document.querySelector('#command');
const copy = document.querySelector('#copy');
const warning = document.querySelector('#warning');
const status = document.querySelector('#copy-status');
const { performance, gamemode, fsr, mlfg, indicator, manual, placement,
  distro, vendor, generation, proton, search, override, sdlVideo, dotaPulse,
  noDxr, noMicromaps, rdna3Mlfg, protonWayland, forceHdr, legacyDxvkHdr,
  mangohud, fpsCap, gamescope, gameWidth, gameHeight, outputWidth, outputHeight,
  gamescopeFullscreen, gamescopeGrabCursor, gamescopeHdr, protonLog, disableLsfg,
  dxvkCompiler, protonSdl, noNtsync, noFsync, noUploadHvv, dlssUpgrade, disableXalia } = form.elements;
const profileOptions = [
  { options: [dlssUpgrade], getCompatibility: getDlssCompatibility },
  { options: [fsr, mlfg, indicator, rdna3Mlfg], getCompatibility: getFsrCompatibility },
  { options: [protonWayland, forceHdr, legacyDxvkHdr, protonSdl, disableXalia], getCompatibility: getDisplayCompatibility },
];
const requiresOption = { rdna3Mlfg: mlfg, forceHdr: protonWayland };
const groups = [...document.querySelectorAll('[data-group]')].map(group => ({
  group,
  rows: [...group.querySelectorAll('.option')].map(row => ({
    row,
    keywords: `${row.textContent} ${row.dataset.keywords ?? ''}`.toLowerCase(),
  })),
}));

function setGenerations() {
  const choices = [['', vendor.value ? 'Select GPU generation' : 'Select GPU vendor first']];
  if (vendor.value) choices.push(...generations[vendor.value], ['other', 'Other / unsure']);
  generation.replaceChildren(...choices.map(([value, label]) => new Option(label, value)));
  generation.disabled = !vendor.value;
}

function filterOptions() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  for (const { group, rows } of groups) {
    for (const { row, keywords } of rows) {
      row.hidden = !terms.every(term => keywords.includes(term));
    }
    group.hidden = rows.every(({ row }) => row.hidden);
  }
  document.querySelector('#search-result').hidden = groups.some(({ group }) => !group.hidden);
}

function render() {
  const profile = { vendor: vendor.value, generation: generation.value, proton: proton.value };
  const docs = document.querySelector('#proton-docs');
  const docsUrl = getProtonDocs(profile.proton);
  docs.hidden = !docsUrl;
  if (docsUrl) docs.href = docsUrl;

  const onCachyOS = distro.value === 'cachyos';
  document.querySelector('#performance-note').textContent = onCachyOS
    ? 'CachyOS provides this wrapper through its settings package.'
    : 'This wrapper comes from CachyOS. Check that it is installed before using it.';
  document.querySelector('#gamemode-note').textContent = onCachyOS
    ? 'CachyOS provides game-performance. Consider using that wrapper if you have it installed.'
    : '';

  let hasUnverified = false;
  const warnings = [];
  const enabled = {};
  for (const { options, getCompatibility } of profileOptions) {
    for (const option of options) {
      const { available, note } = getCompatibility(profile, option.id);
      const required = requiresOption[option.id];
      let blockedReason = '';
      if (option === forceHdr && gamescope.checked) {
        blockedReason = 'Use HDR output in the Gamescope settings when Gamescope is on.';
      } else if (required && !enabled[required.id]) {
        const name = required.labels[0].querySelector('strong').textContent;
        blockedReason = `Turn on ${name} first.`;
      }

      hasUnverified ||= !available;
      option.disabled = Boolean(blockedReason) || (!available && !override.checked);
      document.querySelector(`#${option.id}-note`).textContent = [note, blockedReason].filter(Boolean).join(' ');
      enabled[option.id] = option.checked && !option.disabled;
      if (option.checked && (blockedReason || !available)) {
        const name = option.labels[0].querySelector('strong').textContent;
        const reason = blockedReason || (option.disabled
          ? 'This option is outside your system profile’s documented support.'
          : 'This option is unverified for your system profile.');
        warnings.push(`${name}. ${reason}`);
      }
    }
  }
  document.querySelector('#override-row').hidden = !hasUnverified;
  document.querySelector('#mango-settings').hidden = !mangohud.checked;
  document.querySelector('#mango-gamescope-note').hidden = !gamescope.checked;
  fpsCap.disabled = gamescope.checked;
  document.querySelector('#gamescope-settings').hidden = !gamescope.checked;
  if (enabled.mlfg && !enabled.fsr) {
    warnings.push('Machine-learning frame generation needs FSR 4.0.3 or newer. Check your Proton build and enable the FSR 4 upgrade if needed.');
  }
  if (performance.checked && !onCachyOS) {
    warnings.push('Check that game-performance is installed on your selected distro.');
  }

  const result = generateLaunchString({
    performance: performance.checked,
    gamemode: gamemode.checked,
    ...enabled,
    mangohud: mangohud.checked,
    fpsCap: fpsCap.value,
    gamescope: gamescope.checked ? {
      gameWidth: gameWidth.value,
      gameHeight: gameHeight.value,
      outputWidth: outputWidth.value,
      outputHeight: outputHeight.value,
      fullscreen: gamescopeFullscreen.checked,
      grabCursor: gamescopeGrabCursor.checked,
      hdr: gamescopeHdr.checked,
    } : null,
    protonLog: protonLog.checked,
    dxvkCompiler: dxvkCompiler.checked,
    noNtsync: noNtsync.checked,
    noFsync: noFsync.checked,
    noUploadHvv: noUploadHvv.checked,
    disableLsfg: disableLsfg.checked,
    sdlVideo: sdlVideo.value,
    dotaPulse: dotaPulse.checked,
    noDxr: noDxr.checked,
    noMicromaps: noMicromaps.checked,
    manual: manual.value,
    placement: placement.value,
  });

  preview.value = result.command;
  warning.textContent = [result.error, ...warnings].filter(Boolean).join(' ');
  warning.hidden = !warning.textContent;
  copy.disabled = Boolean(result.error);
  status.textContent = '';
  manual.placeholder = { before: 'e.g. MANGOHUD=1', after: 'e.g. -windowed' }[placement.value] ?? '';
  manual.setAttribute('aria-invalid', String(Boolean(result.error) && Boolean(placement.value || manual.value.includes('%command%'))));
  placement.setAttribute('aria-invalid', String(Boolean(manual.value.trim()) && !placement.value));
}

form.addEventListener('input', ({ target }) => {
  if (target === search) {
    filterOptions();
    return;
  }
  if (target === vendor) setGenerations();
  if (target === performance && performance.checked) gamemode.checked = false;
  if (target === gamemode && gamemode.checked) performance.checked = false;
  render();
});
form.addEventListener('submit', (event) => event.preventDefault());
document.querySelector('#reset').addEventListener('click', () => {
  form.reset();
  setGenerations();
  filterOptions();
  render();
});

copy.addEventListener('click', async () => {
  const command = preview.value;
  try {
    await navigator.clipboard.writeText(command);
    if (preview.value === command) status.textContent = 'Copied to clipboard.';
  } catch {
    if (preview.value !== command) return;
    preview.focus();
    preview.select();
    status.textContent = 'Press Ctrl+C or ⌘C to copy the selected string.';
  }
});

setGenerations();
filterOptions();
render();
