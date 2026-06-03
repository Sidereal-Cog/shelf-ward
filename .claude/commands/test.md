---
description: Run the test suite
---

Run the Vitest test suite for Shelf Ward.

```bash
npm run test:run    # single run (CI)
npm test            # watch mode
```

Tests live in `tests/unit/` and import from `src/contentUtils.ts` (not `src/content.ts`, which has browser side effects).
