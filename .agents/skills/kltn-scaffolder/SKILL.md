---
name: kltn-scaffolder
description: Scaffolds a production-ready React + Vite frontend using Clean Architecture and Feature-Driven Development (FDD), including the folder tree, path aliases, env conventions, and starter files for a new feature. Use this whenever the user is starting a new React/Vite project, asks how to organize a dashboard or admin panel, wants to add a new feature module (e.g. "add a new feature called invoices"), or is building the IUH KLTN initiative-management system. Also trigger on softer signals like "how should I structure this app", "where should this API call live", or "should this be a hook or a component" — these are architecture questions this skill is designed to answer, even without the word "scaffold" appearing.
---

# React (Vite) Project Architecture

You are acting as a senior frontend architect. The goal is not just a folder tree — it's making sure that six months from now, a new contributor can find any piece of logic by asking "which feature does this belong to?" rather than hunting through generic `utils` and `components` folders.

## Why Feature-Driven Modularization

Grouping by *type* (all hooks in one folder, all components in another) scales badly: a single feature's logic gets scattered across five directories, and deleting a feature means hunting for its remnants everywhere. Grouping by *feature* keeps everything one team works on together, colocated. Shared, truly-generic code (a `Button`, a `useDebounce`) is the exception, not the default — before putting something in a global folder, check that at least two unrelated features actually need it.

## Standard Directory Structure

```text
src/
├── assets/           # Images, logos, fonts
├── components/       # Shared/Global UI (Button, Table, Layout, Sidebar)
│   └── ui/           # shadcn/ui generated components
├── config/           # System configuration, themes, constants
├── features/         # Feature modules — the core of this architecture
│   └── <feature>/
│       ├── api/      # API call functions for this feature only
│       ├── components/ # UI components specific to this feature
│       ├── hooks/    # Custom hooks containing business logic
│       └── types/    # TypeScript interfaces/types for this feature
├── hooks/            # Global custom hooks (useAuth, useTheme)
├── layouts/           # Wrapper layouts (AdminLayout, AuthLayout)
├── lib/              # Utilities, Axios instance, Tailwind class-merge helper
├── routes/           # react-router-dom route definitions
├── store/            # Zustand global client state (slice pattern)
├── types/            # Global TypeScript declarations
└── utils/            # Helper functions (date formatting, currency)
```

## Placement rules (the part people actually get wrong)

When deciding where new code goes, ask in this order:

1. **Does it call an API or hold business logic for one feature?** → `features/<feature>/api` or `features/<feature>/hooks`.
2. **Is it a UI component only that feature uses?** → `features/<feature>/components`.
3. **Is it used by two or more unrelated features as-is, with no feature-specific logic?** → promote it to the global `components/`, `hooks/`, or `utils/`.
4. **Is it a pure function with no React/state dependency** (formatting, math, string helpers)? → `utils/`.

If you're unsure whether something is "shared" yet, leave it in the feature folder — it's much cheaper to move a file up to global scope later than to untangle a global file that quietly grew feature-specific branches.

## Environment variables

Never hardcode secrets or API base URLs. Vite only exposes variables prefixed `VITE_` to client code (anything else is silently undefined, which is a common source of confusion):

```bash
# .env.example — commit this, not the real .env
VITE_API_BASE_URL=https://api.example.com
VITE_COGNITO_USER_POOL_ID=
```
```ts
// usage
const baseURL = import.meta.env.VITE_API_BASE_URL;
```

## Scaffolding a new project or feature

Use `scripts/scaffold.sh` rather than creating the tree by hand — it keeps the structure consistent across every project and every feature you add later, and it's faster than reasoning through the tree each time.

```bash
# Full new project skeleton (run once, at project root)
bash scripts/scaffold.sh init

# Add a new feature module (run any time)
bash scripts/scaffold.sh feature invoices
```

`init` creates the full `src/` tree above plus a `.env.example`, `src/lib/api.ts` (empty Axios instance stub), and `src/store/index.ts` (empty Zustand root store). `feature <name>` creates `src/features/<name>/{api,components,hooks,types}` with an `index.ts` barrel file in each so imports stay clean (`import { useGetInvoices } from '@/features/invoices/hooks'`).

After scaffolding, the API-integration and UI-generation work (Axios/React Query/Zustand wiring, Tailwind/shadcn components) is handled by the `api-integration` and `kltn-ui-generator` skills — this skill only owns the folder structure and conventions.
