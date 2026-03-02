# IntentMerge Example Scenarios

Real-world test cases organized by category. Each scenario has three files:

- `base.tsx` — the common ancestor before changes
- `branch-a.tsx` — what Developer A changed
- `branch-b.tsx` — what Developer B changed

Run any scenario with:

```bash
intentmerge resolve -b base.tsx -a branch-a.tsx -c branch-b.tsx -o resolved.tsx
```

## Scenarios

| Folder                     | Scenario                                         | Expected          |
| -------------------------- | ------------------------------------------------ | ----------------- |
| `auth/login-form`          | A added loading state, B added validation errors | `auto-safe`       |
| `auth/user-context`        | Both modified `useUser` hook differently         | `manual-required` |
| `data-fetching/user-list`  | A added pagination, B added search               | `auto-safe`       |
| `data-fetching/api-client` | Both modified base URL + error handler           | `manual-required` |
| `ui-components/button`     | A added `size` prop, B added `icon` prop         | `auto-safe`       |
| `ui-components/modal`      | Both rewrote close handler                       | `manual-required` |
| `hooks/use-debounce`       | A renamed internal var, B changed delay logic    | `auto-safe`       |
| `hooks/use-fetch`          | Both changed dependency arrays differently       | `manual-required` |
| `forms/contact-form`       | A added new field, B added submit validation     | `auto-safe`       |
| `forms/form-schema`        | Both modified same Zod schema fields             | `manual-required` |
