import { generations, getAmdGraphicsCompatibility, getDisplayCompatibility, getDlssCompatibility, getFsrCompatibility, getProtonDocs } from './profile.mjs';
import { generateLaunchString } from './generator.mjs';
import { decodeLaunchString } from './decoder.mjs';

const form = document.querySelector('#options');
const preview = document.querySelector('#command');
const copy = document.querySelector('#copy');
const warning = document.querySelector('#warning');
const status = document.querySelector('#copy-status');
const profileStatus = document.querySelector('#profile-status');
const clearProfile = document.querySelector('#clear-profile');
const expandAll = document.querySelector('#expand-all');
const jumpToCommand = document.querySelector('#jump-to-command');
const copyLabel = copy.querySelector('span');
let copyTimer;
const profileStorageKey = 'steam-launch-options-generator:system-profile';
const { performance, gamemode, fsr, mlfg, indicator, manual, manualAfter, placement,
  distro, vendor, generation, proton, rememberProfile, search, override, sdlVideo, dotaPulse,
  noDxr, noMicromaps, rdna3Mlfg, protonWayland, forceHdr, legacyDxvkHdr,
  mangohud, fpsLimiter, fpsCap, gamescope, gameWidth, gameHeight, outputWidth, outputHeight,
  gamescopeFullscreen, gamescopeGrabCursor, gamescopeHdr, protonLog, disableLsfg,
  pulseLatency, deviceMemory, sharedMemory, renderer,
  dxvkCompiler, protonSdl, noNtsync, noFsync, noUploadHvv, dlssUpgrade, disableXalia, disableRadvHiz, mesaAntiLag } = form.elements;
const profileFields = [distro, vendor, proton, generation];
const profileOptions = [
  { options: [disableRadvHiz, mesaAntiLag], getCompatibility: getAmdGraphicsCompatibility },
  { options: [dlssUpgrade], getCompatibility: getDlssCompatibility },
  { options: [fsr, mlfg, indicator, rdna3Mlfg], getCompatibility: getFsrCompatibility },
  { options: [protonWayland, forceHdr, legacyDxvkHdr, protonSdl, disableXalia], getCompatibility: getDisplayCompatibility },
];
const requiresOption = { rdna3Mlfg: mlfg, forceHdr: protonWayland };

function symptomTerms(text) {
  return (text.toLowerCase().replaceAll('’', "'").match(/[a-z0-9']+/g) ?? [])
    .filter(term => !/^(a|an|the|i|my|game|is|are|in|on|with|when|while|after|enabling|turning)$/.test(term));
}

const groups = [...document.querySelectorAll('[data-group]')].map(group => ({
  group,
  rows: [...group.querySelectorAll('.option, [data-search-row]')].map(row => ({
    row,
    keywords: `${row.textContent} ${row.dataset.keywords ?? ''}`.toLowerCase(),
    symptoms: (row.dataset.symptoms ?? '').split('|').filter(Boolean).map(symptomTerms),
  })),
}));
let openBeforeSearch = null;

function setGenerations() {
  const choices = [['', vendor.value ? 'Select generation' : 'Select vendor first']];
  if (vendor.value) choices.push(...generations[vendor.value], ['other', 'Other / unsure']);
  generation.replaceChildren(...choices.map(([value, label]) => new Option(label, value)));
  generation.disabled = !vendor.value;
}

function getSystemProfile() {
  return Object.fromEntries(profileFields.map(field => [field.id, field.value]));
}

function applySystemProfile(profile) {
  for (const field of profileFields) {
    if (field === generation) setGenerations();
    const value = profile?.[field.id];
    field.value = [...field.options].some(option => option.value === value) ? value : '';
  }
}

function loadSystemProfile() {
  try {
    const saved = localStorage.getItem(profileStorageKey);
    if (saved === null) return null;
    const record = JSON.parse(saved);
    if (record?.remember === true && record.profile && typeof record.profile === 'object' && !Array.isArray(record.profile)) {
      return record.profile;
    }
    // Profiles saved by the previous version were saved without opt-in.
    localStorage.removeItem(profileStorageKey);
  } catch {
    return null;
  }
  return null;
}

function saveSystemProfile() {
  try {
    if (rememberProfile.checked) {
      localStorage.setItem(profileStorageKey, JSON.stringify({ remember: true, profile: getSystemProfile() }));
      profileStatus.textContent = '';
    } else {
      localStorage.removeItem(profileStorageKey);
      profileStatus.textContent = 'Saved profile removed.';
    }
  } catch {
    profileStatus.textContent = rememberProfile.checked
      ? 'Browser storage is unavailable. Your profile applies to this page only.'
      : 'Browser storage is unavailable. The saved profile could not be removed.';
  }
}

function syncExpandButton() {
  const visible = groups.filter(({ group }) => !group.hidden);
  expandAll.hidden = !visible.length;
  expandAll.textContent = visible.every(({ group }) => group.open) ? 'Collapse all' : 'Expand all';
}

for (const { group } of groups) group.addEventListener('toggle', syncExpandButton);
expandAll.addEventListener('click', () => {
  const expand = groups.some(({ group }) => !group.hidden && !group.open);
  for (const { group } of groups) {
    if (!group.hidden) group.open = expand;
  }
});

document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
  if (form.closest('[hidden]') || document.querySelector(':popover-open')) return;
  if (event.target.matches('textarea, select, input:not([type="checkbox"]), [contenteditable]')) return;
  event.preventDefault();
  search.focus();
});

function filterOptions() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const symptoms = symptomTerms(search.value);
  const searching = terms.length > 0;
  if (searching && !openBeforeSearch) {
    openBeforeSearch = new Set(groups.filter(({ group }) => group.open).map(({ group }) => group));
  }

  for (const { group, rows } of groups) {
    for (const { row, keywords, symptoms: phrases } of rows) {
      const matchesKeyword = terms.every(term => keywords.includes(term));
      const matchesSymptom = symptoms.length > 0
        && phrases.some(phrase => symptoms.every(term => phrase.includes(term)));
      row.hidden = !matchesKeyword && !matchesSymptom;
    }
    group.hidden = rows.every(({ row }) => row.hidden);
    if (searching) group.open = !group.hidden;
    else if (openBeforeSearch) group.open = openBeforeSearch.has(group);
  }

  if (!searching) openBeforeSearch = null;
  syncExpandButton();
  document.querySelector('#search-result').hidden = groups.some(({ group }) => !group.hidden);
}

function clearCopyFeedback() {
  clearTimeout(copyTimer);
  copy.classList.remove('copied');
  copyLabel.textContent = 'Copy launch string';
  status.textContent = '';
}

function render() {
  const profile = getSystemProfile();
  clearProfile.disabled = !rememberProfile.checked && !Object.values(profile).some(Boolean);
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
  document.querySelector('#mango-gamescope-note').hidden = !mangohud.checked || !gamescope.checked;
  document.querySelector('#fps-settings').hidden = !fpsLimiter.value;
  fpsCap.disabled = !fpsLimiter.value || (fpsLimiter.value === 'mangohud' && (!mangohud.checked || gamescope.checked));
  if (fpsLimiter.value === 'mangohud' && fpsCap.disabled) {
    warnings.push('For a MangoHud FPS cap, enable MangoHud and turn off Gamescope. You can also choose DXVK or vkd3d-proton for compatible games.');
  }
  if (gamescope.checked && gamescopeHdr.checked && enabled.protonWayland) {
    warnings.push('For Gamescope HDR, turn off native Wine Wayland to use Gamescope’s XWayland HDR path.');
  }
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
    fpsLimiter: fpsLimiter.value,
    fpsCap: fpsCap.value,
    pulseLatency: pulseLatency.value,
    deviceMemory: deviceMemory.value,
    sharedMemory: sharedMemory.value,
    renderer: renderer.value,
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
    manualAfter: manualAfter.value,
    placement: placement.value,
  });

  preview.value = result.command;
  const commandWarning = result.command && (manual.value.trim() || (placement.value === 'both' && manualAfter.value.trim()))
    ? decodeLaunchString(result.command).warning : '';
  warning.textContent = [result.error, commandWarning, ...warnings].filter(Boolean).join(' ');
  warning.hidden = !warning.textContent;
  copy.disabled = Boolean(result.error);
  jumpToCommand.hidden = result.command === '%command%' && warning.hidden;
  jumpToCommand.textContent = warning.hidden ? 'View launch string ↓' : 'Review warning ↓';
  clearCopyFeedback();
  document.querySelector('#manual-after-settings').hidden = placement.value !== 'both';
  manualAfter.disabled = placement.value !== 'both';
  manual.labels[0].textContent = placement.value === 'both' ? 'Flags before the launcher' : 'Flags';
  manual.placeholder = placement.value === 'after' ? 'e.g. -windowed' : 'e.g. MANGOHUD=1';
  manual.setAttribute('aria-invalid', String(Boolean(result.error) && Boolean(placement.value || manual.value.includes('%command%'))));
  placement.setAttribute('aria-invalid', String(Boolean(manual.value.trim()) && !placement.value));
}

form.addEventListener('input', ({ target }) => {
  if (target === search) {
    filterOptions();
    return;
  }
  if (target === vendor) setGenerations();
  if (target === rememberProfile || (rememberProfile.checked && profileFields.includes(target))) saveSystemProfile();
  if (target === performance && performance.checked) gamemode.checked = false;
  if (target === gamemode && gamemode.checked) performance.checked = false;
  render();
});
form.addEventListener('submit', (event) => event.preventDefault());
function resetLaunchOptions() {
  const profile = getSystemProfile();
  const remember = rememberProfile.checked;
  form.reset();
  rememberProfile.checked = remember;
  applySystemProfile(profile);
  openBeforeSearch = null;
  for (const { group } of groups) group.open = false;
  filterOptions();
}

document.querySelector('#reset').addEventListener('click', () => {
  resetLaunchOptions();
  render();
});

export function canImportOption(field) {
  const profileOption = profileOptions.find(({ options }) => options.includes(form.elements[field]));
  return !profileOption || profileOption.getCompatibility(getSystemProfile(), field).available;
}

export function applyLaunchImport({ gamescope: importedGamescope, ...options }) {
  resetLaunchOptions();
  if (importedGamescope) {
    const { fullscreen, grabCursor, hdr, ...dimensions } = importedGamescope;
    Object.assign(options, dimensions, {
      gamescope: true,
      gamescopeFullscreen: Boolean(fullscreen),
      gamescopeGrabCursor: Boolean(grabCursor),
      gamescopeHdr: Boolean(hdr),
    });
  }
  for (const [field, value] of Object.entries(options)) {
    const control = form.elements[field];
    if (control.type === 'checkbox') control.checked = value;
    else control.value = value;
    if (value) control.closest('details').open = true;
  }
  render();
  preview.focus();
}

clearProfile.addEventListener('click', () => {
  applySystemProfile(null);
  if (rememberProfile.checked) {
    rememberProfile.checked = false;
    saveSystemProfile();
  }
  render();
  distro.focus();
});

window.addEventListener('storage', event => {
  if (rememberProfile.checked && event.key === profileStorageKey && event.newValue === null) {
    rememberProfile.checked = false;
    profileStatus.textContent = 'Saved profile removed.';
    render();
  }
});

jumpToCommand.addEventListener('click', () => {
  preview.focus();
  preview.scrollIntoView({ block: 'center' });
});

const mascot = document.querySelector('.mascot');
const sprite = mascot.querySelector('img');
const regularSprite = sprite.getAttribute('src');
const motion = document.querySelector('#motion');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let midnightTimer;

function syncSeason() {
  clearTimeout(midnightTimer);
  if (document.hidden) return;

  const now = new Date();
  const source = now.getMonth() === 11 ? './assets/tux-december.png' : regularSprite;
  if (sprite.getAttribute('src') !== source) sprite.src = source;

  // Local midnight can be more or less than 24 hours away when clocks change.
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  midnightTimer = setTimeout(syncSeason, midnight - now);
}

document.addEventListener('visibilitychange', syncSeason);
syncSeason();

function syncMotion() {
  const paused = document.documentElement.classList.contains('still');
  motion.title = paused ? 'Play animations' : 'Pause animations';
  motion.setAttribute('aria-label', motion.title);
  mascot.disabled = paused || reducedMotion.matches;
  if (mascot.disabled) mascot.classList.remove('launching');
}

motion.addEventListener('click', () => {
  document.documentElement.classList.toggle('still');
  syncMotion();
});
reducedMotion.addEventListener('change', syncMotion);
syncMotion();

function launchRocket() {
  if (!mascot.disabled && mascot.getBoundingClientRect().bottom > 0) {
    mascot.classList.add('launching');
  }
}

mascot.addEventListener('click', launchRocket);
mascot.addEventListener('animationend', event => {
  if (event.animationName === 'liftoff') mascot.classList.remove('launching');
});

copy.addEventListener('click', async () => {
  const command = preview.value;
  clearCopyFeedback();
  try {
    await navigator.clipboard.writeText(command);
    if (preview.value !== command) return;
    copy.classList.add('copied');
    copyLabel.textContent = 'Copied!';
    status.textContent = 'Copied to clipboard.';
    copyTimer = setTimeout(clearCopyFeedback, 2200);
    launchRocket();
  } catch {
    if (preview.value !== command) return;
    preview.focus();
    preview.select();
    status.textContent = 'Press Ctrl+C or ⌘C to copy the selected string.';
  }
});

const savedProfile = loadSystemProfile();
rememberProfile.checked = savedProfile !== null;
applySystemProfile(savedProfile);
filterOptions();
render();
