import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { findCheckboxes } from './markdown-plan.mjs';

/**
 * Create git worktree lifecycle helpers extracted from `scripts/ticket.mjs`.
 */
export function createWorktreeOps({
  repoRoot,
  config,
  opts,
  git,
  fail,
  readPlan,
  writePlan,
  allPlans,
}) {
  function worktreeGit(dir, args) {
    return execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }

  function registeredWorktrees(dir = repoRoot) {
    return worktreeGit(dir, ['worktree', 'list', '--porcelain', '-z'])
      .split('\0\0').filter(Boolean).map((record) => {
        const fields = new Map(record.split('\0').map((field) => {
          const space = field.indexOf(' ');
          return space < 0 ? [field, ''] : [field.slice(0, space), field.slice(space + 1)];
        }));
        return {
          path: resolve(fields.get('worktree')),
          head: fields.get('HEAD'),
          branch: fields.get('branch')?.replace(/^refs\/heads\//, ''),
          locked: fields.has('locked'),
          bare: fields.has('bare'),
        };
      });
  }

  function comparablePath(path) {
    const full = resolve(path).replace(/\\/g, '/');
    return process.platform === 'win32' ? full.toLowerCase() : full;
  }

  function containsPath(root, path) {
    const parent = comparablePath(root);
    const child = comparablePath(path);
    return child === parent || child.startsWith(`${parent}/`);
  }

  function assertWorktreePath(root, path) {
    if (!containsPath(root, path)) fail(`path is outside the checkout: ${path}`);
    for (let entry = path; comparablePath(entry) !== comparablePath(root); entry = dirname(entry)) {
      if (lstatSync(entry, { throwIfNoEntry: false })?.isSymbolicLink())
        fail(`worktree path contains a symbolic link: ${entry}`);
    }
  }

  function worktreeIsMerged(root, head) {
    const branches = config.protectedBranches || ['main', 'master', 'develop'];
    return branches.flatMap((branch) => [`refs/remotes/origin/${branch}`, `refs/heads/${branch}`])
      .some((ref) => {
        try {
          worktreeGit(root, ['merge-base', '--is-ancestor', head, ref]);
          return true;
        } catch {
          return false;
        }
      });
  }

  function worktreePlan(full, root, plansDirRel = config.plansDir || 'docs/plans') {
    if (!containsPath(join(root, plansDirRel), full))
      fail(`plan is outside ${plansDirRel}: ${full}`);
    assertWorktreePath(root, full);
    const plan = readPlan(full);
    plan.rel = relative(root, full).replace(/\\/g, '/');
    return plan;
  }

  function planWorktreeBranch(plan) {
    return plan.meta.branch || `feat/${basename(plan.rel, '.plan.md')
      .replace(/^[^/]+-Plan-/, '').toLowerCase()}`;
  }

  function worktreePlanClosed(plan) {
    if (['done', 'shipped'].includes(plan.meta.status)) return true;
    const { items } = findCheckboxes(plan.body);
    return items.length > 0 && items.every((item) => item.openIndex === null);
  }

  function worktreeCatalog(entries) {
    const [main, ...linked] = entries;
    const plans = new Map(allPlans(main.path).map((plan) => [plan.rel, { plan, entry: main }]));
    for (const entry of linked) {
      if (!entry.branch || !existsSync(entry.path)) continue;
      for (const plan of allPlans(entry.path)) {
        if (planWorktreeBranch(plan) === entry.branch)
          plans.set(plan.rel, { plan, entry });
      }
    }
    return [...plans.values()];
  }

  function ensurePlanWorktree(entries, branch, plan, { name, noCreate = false } = {}) {
    const [main] = entries;
    if (main.bare) fail('worktree commands require a non-bare primary checkout');
    if (typeof branch !== 'string' || !branch || branch.startsWith('-'))
      fail('a valid worktree branch is required');
    if (plan && worktreeCatalog(entries).some(({ plan: other }) =>
      other.rel !== plan.rel && !worktreePlanClosed(other) && planWorktreeBranch(other) === branch))
      fail(`multiple active plans claim worktree branch: ${branch}`);
    const existing = entries.find((entry) => entry.branch === branch);
    if (existing) {
      if (!existsSync(existing.path)) fail(`registered worktree is missing: ${existing.path}`);
      if (plan && !existsSync(join(existing.path, plan.rel)))
        fail(`branch ${branch} is already checked out without ${plan.rel}: ${existing.path}`);
      return { path: existing.path, created: false };
    }

    const leaf = name || branch.replace(/^[^/]+\//, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
    if (!/^[a-zA-Z0-9_-]+$/.test(leaf)) fail(`invalid worktree directory name: ${leaf}`);
    const parent = join(main.path, '.worktrees');
    let path = join(parent, leaf);
    if (!name && entries.some((entry) => comparablePath(entry.path) === comparablePath(path))) {
      const suffix = createHash('sha256').update(branch).digest('hex').slice(0, 8);
      path = join(parent, `${leaf}-${suffix}`);
    }
    if (noCreate) fail(`worktree does not exist: ${path}`);
    if (existsSync(path) || entries.some((entry) => comparablePath(entry.path) === comparablePath(path)))
      fail(`worktree path is already occupied: ${path}`);
    assertWorktreePath(main.path, parent);
    if (opts.dryRun) return { path, created: false };
    if (existsSync(parent) && !containsPath(realpathSync(main.path), realpathSync(parent)))
      fail(`worktree directory resolves outside the primary checkout: ${parent}`);
    mkdirSync(parent, { recursive: true });
    const branchExists = Boolean(git(['show-ref', '--verify', `refs/heads/${branch}`], { allowFail: true }));
    try {
      const checkout = branchExists ? branch : worktreeGit(repoRoot, ['rev-parse', 'HEAD']).trim();
      worktreeGit(main.path, ['worktree', 'add', ...(branchExists ? [] : ['-b', branch]), '--', path, checkout]);
    } catch (error) {
      fail(`git worktree add failed: ${error.stderr?.trim() || error.message}`);
    }
    const envPath = join(main.path, '.env');
    const workerEnv = join(path, '.env');
    if (existsSync(envPath) && !lstatSync(workerEnv, { throwIfNoEntry: false }))
      cpSync(envPath, workerEnv, { force: false });
    if (plan) {
      const full = join(path, plan.rel);
      assertWorktreePath(path, full);
      if (existsSync(full) && !containsPath(realpathSync(path), realpathSync(full)))
        fail(`worktree plan resolves outside its checkout: ${full}`);
      const workerPlan = branchExists && existsSync(full)
        ? worktreePlan(full, path)
        : { ...plan, full, meta: { ...plan.meta } };
      workerPlan.meta.worktree = basename(path);
      workerPlan.meta.branch = branch;
      if (['planned', 'draft'].includes(workerPlan.meta.status))
        workerPlan.meta.status = 'in-progress';
      mkdirSync(dirname(full), { recursive: true });
      writePlan(workerPlan);
    }
    return { path, created: true };
  }

  function pruneLinkedWorktrees({ dirs, dryRun = false, filter }) {
    let totalPruned = 0;
    let candidates = 0;
    for (const dir of dirs) {
      const [main, ...linked] = registeredWorktrees(dir);
      if (main.bare) continue;
      for (const entry of linked) {
        const path = entry.path;
        if (
          entry.locked ||
          !existsSync(path) ||
          containsPath(path, repoRoot) ||
          containsPath(path, process.cwd()) ||
          !containsPath(join(realpathSync(main.path), '.worktrees'), realpathSync(path))
        ) {
          continue;
        }
        try {
          if (worktreeGit(path, ['status', '--porcelain=v1', '-z', '--untracked-files=all'])) {
            continue;
          }
          if (filter && !filter({ main, entry })) continue;
        } catch {
          continue;
        }
        candidates++;
        if (dryRun) {
          console.log(`[dry-run] Would prune worktree in ${basename(main.path)}: ${path}`);
          continue;
        }
        try {
          worktreeGit(main.path, ['worktree', 'remove', '--', path]);
          console.log(`Pruned worktree in ${basename(main.path)}: ${entry.branch || basename(path)}`);
          totalPruned++;
        } catch (error) {
          console.warn(`Could not prune ${path}: ${error.stderr?.trim() || error.message}`);
        }
      }
    }
    if (dryRun) console.log(`[dry-run] ${candidates} worktree(s) eligible.`);
    console.log(`Prune complete: ${totalPruned} worktree(s) pruned.`);
    return { totalPruned, candidates };
  }

  return {
    worktreeGit,
    registeredWorktrees,
    comparablePath,
    containsPath,
    assertWorktreePath,
    worktreeIsMerged,
    worktreePlan,
    planWorktreeBranch,
    worktreePlanClosed,
    worktreeCatalog,
    ensurePlanWorktree,
    pruneLinkedWorktrees,
  };
}
