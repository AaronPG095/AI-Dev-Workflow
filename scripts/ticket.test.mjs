// Compatibility entry point for existing downstream verification commands.
// Run node --test scripts/tests/*.test.mjs to execute the suites in parallel.
import './tests/commands.test.mjs';
import './tests/distribution-sync.test.mjs';
import './tests/fleet-worktrees.test.mjs';
import './tests/plans-workflow.test.mjs';
import './tests/quality-gates.test.mjs';
import './tests/ticket-lifecycle.test.mjs';
