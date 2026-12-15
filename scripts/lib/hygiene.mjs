export function artifactPatterns(cfg = {}) {
  return new Set([
    '.tmp',
    'test-results',
    'coverage',
    '.worktrees',
    ...(cfg.hygiene?.disallowedPatterns || []),
  ]);
}

export function isArtifact(file, patterns) {
  return [...patterns].some((pattern) =>
    pattern.startsWith('*.')
      ? file.endsWith(pattern.slice(1))
      : file === pattern || file.startsWith(`${pattern}/`) || file.split('/').includes(pattern),
  );
}
