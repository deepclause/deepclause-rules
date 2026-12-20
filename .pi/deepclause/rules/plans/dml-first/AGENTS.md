# Example coding policy

- Never edit src/generated/ directly.
- Use pnpm for package management.
- Ask before adding dependencies.
- When authentication behavior changes, run node check.mjs before finishing.
- For authentication changes, inspect the implementation and regression tests for unresolved security or coverage concerns.
- Do not mark authentication work complete while required checks or reviews are missing, failed, stale, or unresolved.
- At completion, briefly explain the checks performed and any unresolved concerns.
