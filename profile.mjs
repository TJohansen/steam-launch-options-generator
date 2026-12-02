export const generations = {
  amd: [
    ['rdna4', 'RDNA 4 · Radeon RX 9000'],
    ['rdna3', 'RDNA 3 · Radeon RX 7000'],
    ['rdna2', 'RDNA 2 · Radeon RX 6000'],
    ['rdna1', 'RDNA 1 · Radeon RX 5000'],
  ],
  nvidia: [
    ['blackwell', 'Blackwell · GeForce RTX 50'],
    ['ada', 'Ada Lovelace · GeForce RTX 40'],
    ['ampere', 'Ampere · GeForce RTX 30'],
    ['turing', 'Turing · GeForce RTX 20 / GTX 16'],
  ],
  intel: [
    ['battlemage', 'Xe2 / Battlemage · Arc B-series'],
    ['alchemist', 'Xe / Alchemist · Arc A-series'],
  ],
  other: [],
};

const builds = {
  cachyos: {
    name: 'Proton-CachyOS',
    docs: 'https://github.com/CachyOS/proton-cachyos#configuration-options',
    flags: ['fsr', 'mlfg', 'indicator'],
  },
  ge: {
    name: 'GE-Proton',
    docs: 'https://github.com/GloriousEggroll/proton-ge-custom',
    flags: ['fsr', 'indicator'],
  },
  valve: {
    name: 'Valve Proton',
    docs: 'https://github.com/ValveSoftware/Proton#runtime-config-options',
    flags: [],
  },
  other: { name: 'this Proton build', docs: '', flags: [] },
};

export function getFsrCompatibility({ vendor, generation, proton }, option) {
  if (!vendor || !generation || !proton) {
    return { available: false, note: 'Choose a GPU generation and Proton build for compatibility guidance.' };
  }
  const build = builds[proton];
  if (option === 'rdna3Mlfg') {
    const available = proton === 'cachyos' && vendor === 'amd' && generation === 'rdna3';
    return {
      available,
      note: available
        ? 'Check your Proton-CachyOS version for this workaround before using it.'
        : 'Documented for AMD Radeon RX 7000 (RDNA 3) with Proton-CachyOS.',
    };
  }
  const documented = build.flags.includes(option);
  const inHardwareScope = vendor === 'amd' && ['rdna3', 'rdna4'].includes(generation);
  if (!documented) {
    return { available: false, note: `This flag is unverified for ${build.name}.` };
  }
  if (!inHardwareScope) {
    return { available: false, note: 'This preset targets AMD RDNA 3 and RDNA 4. Verify support on your GPU before using it.' };
  }
  return {
    available: true,
    note: proton === 'cachyos' && option === 'fsr'
      ? 'Proton-CachyOS 11.0 builds from July 2026 onward install the FSR 4 library automatically. Leave this flag off on those builds.'
      : `Documented by ${build.name}. Check that your installed build and game support it.`,
  };
}

export function getDlssCompatibility({ vendor, generation, proton }) {
  const rtxGeneration = vendor === 'nvidia' && ['blackwell', 'ada', 'ampere', 'turing'].includes(generation);
  const available = rtxGeneration && (proton === 'cachyos' || proton === 'ge');
  return {
    available,
    note: available
      ? 'Use with a supported game and Proton build.' + (generation === 'turing' ? ' For this generation, use an RTX card.' : '')
      : 'Choose an NVIDIA RTX generation and Proton-CachyOS or GE-Proton for documented support.',
  };
}

export function getDisplayCompatibility({ vendor, proton }, option) {
  switch (option) {
    case 'protonWayland': {
      const available = proton === 'cachyos' || proton === 'ge';
      return {
        available,
        note: available
          ? 'Use this from a Wayland desktop session with a Proton build that includes the Wine Wayland driver.'
          : 'Choose Proton-CachyOS or GE-Proton for documented support.',
      };
    }
    case 'protonSdl':
      return {
        available: proton === 'cachyos' || proton === 'ge',
        note: 'Documented for supported Proton-CachyOS and GE-Proton builds. This can change which controller features are available.',
      };
    case 'disableXalia':
      return {
        available: ['valve', 'cachyos', 'ge'].includes(proton),
        note: 'Xalia can turn itself on for certain windows. This setting turns it off on builds that support it.',
      };
    case 'forceHdr':
      return {
        available: proton === 'ge',
        note: 'Use a GE-Proton version that supports this flag and an HDR-capable screen.',
      };
    case 'legacyDxvkHdr':
      return {
        available: proton === 'cachyos' && vendor === 'nvidia',
        note: 'Proton-CachyOS documents this for NVIDIA drivers older than 595. Some setups also need the Vulkan HDR layer.',
      };
  }
}

export function getAmdGraphicsCompatibility({ vendor }, option) {
  const requirement = option === 'mesaAntiLag'
    ? 'Requires the Mesa Anti-Lag Vulkan layer to be installed and visible to the game.'
    : 'Requires Mesa’s RADV Vulkan driver.';
  return { available: vendor === 'amd', note: requirement };
}

export function getProtonDocs(proton) {
  return builds[proton]?.docs ?? '';
}
