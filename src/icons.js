const paths = {
  logo: '<circle cx="12" cy="12" r="6"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-35 12 12)"/><path d="M19 2v4m-2-2h4"/>',
  orbit: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-30 12 12)"/><circle cx="20" cy="5.5" r="1.5" fill="currentColor"/>',
  rocket: '<path d="M14 5c2-2 5-2 7-2 0 2 0 5-2 7l-7 7-5-5 7-7Z"/><circle cx="16" cy="8" r="1.5"/><path d="M9 10H5l-3 4 5 1m7 0v4l-4 3-1-5m-3 1-3 3"/>',
  file: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
  sound: '<path d="M3 9v6h4l5 4V5L7 9H3m13 0c2 1 2 5 0 6m3-9c4 3 4 9 0 12"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9H3m13 1 5 5m0-5-5 5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  focus: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  layers: '<path d="m12 3 10 6-10 6L2 9l10-6ZM2 13l10 6 10-6m-20 4 10 6 10-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  play: '<path d="m9 5 11 7-11 7V5Z" fill="currentColor"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  activity: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  gauge: '<path d="M4 17a9 9 0 1 1 16 0m-8-4 4-5m-4 5h.01"/>',
  fuel: '<rect x="4" y="4" width="10" height="16" rx="2"/><path d="M7 7h4v4H7zm7 8h2v2a2 2 0 0 0 4 0V9l-3-3"/>',
  altitude: '<path d="m2 19 7-11 4 7 3-4 6 8H2M17 4h5m-2.5-2v4"/>',
  spark: '<path d="M12 2v20M2 12h20M5 5l14 14m0-14L5 19"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  rotate: '<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
  landing: '<path d="M9 15V8l3-5 3 5v7m-6 0-4 4v2m10-6 4 4v2M2 21h6m8 0h6m-11-4h2"/>',
};
export function icon(name, size = 18) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
}
