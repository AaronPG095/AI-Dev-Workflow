export const COMMAND_GROUPS = {
  Lifecycle: ['new', 'create', 'start', 'prime', 'resume', 'tick', 'defer', 'handoff', 'takeover', 'status', 'log', 'open', 'switch', 'split'],
  'Review & Ship': ['pack', 'review', 'check', 'ci-check', 'lint', 'ship', 'pr', 'merge', 'done', 'ci-done'],
  'Roadmap & Loop': ['roadmap', 'loop', 'improve', 'blueprint', 'ready', 'release', 'fleet', 'wave', 'route', 'step', 'checkpoint', 'run'],
  'Diagnostics & Telemetry': ['help', 'eval', 'audit', 'codex-audit', 'stats', 'doctor', 'verify', 'hygiene', 'recall', 'lesson', 'archive', 'overview', 'map', 'hook', 'adr', 'exec', 'wt', 'init', 'sync', 'model-check'],
};

export const SLASH_COMMANDS = [
  { name: 'adw-help', summary: 'List all ADW CLI and slash commands' },
  { name: 'adw-loop', summary: 'Run roadmap/Codex loop (`adw loop`)' },
  { name: 'adw-improve', summary: 'Audit and assess next step (`adw improve`)' },
  { name: 'adw-audit', summary: 'Run Codex config/token audit (`adw audit`)' },
  { name: 'adw-eval', summary: 'Run skill/prompt eval harness (`adw eval`)' },
  { name: 'adw-stats', summary: 'Show telemetry & token savings (`adw stats`)' },
  { name: 'adw-takeover', summary: 'Get cold-start takeover brief (`adw takeover`)' },
  { name: 'adw-quick-review', summary: 'Run single-pass review (`quick-review`)' },
  { name: 'adw-era', summary: 'Blueprint next-era roadmap (`era-architect`)' },
];

export const KNOWN_COMMANDS = new Set(Object.values(COMMAND_GROUPS).flat());
