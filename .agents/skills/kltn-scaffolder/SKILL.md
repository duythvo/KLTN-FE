---
name: kltn-scaffolder
description: Scaffolds production-ready ReactJS feature modules following the strict project layout and Vercel performance guidelines.
---

# KLTN Production Scaffolder Skill (Vercel Aligned)

## 1. Target Directory Architecture
All generated files must strictly map to this existing workspace layout. Do not create new directories at the `src/` root:
- `src/assets/`      : Static assets (images, fonts, global css).
- `src/components/`  : Shared global UI atomic components (Button, Input, Table).
- `src/context/`     : Global React Context providers (Auth, Theme).
- `src/data/`        : Static mock data, application constants, and enums.
- `src/features/`    : Core domain-driven feature modules.
- `src/hooks/`       : Reusable global Custom Hooks.
- `src/layouts/`     : Layout wrappers (SidebarLayout, AuthLayout).
- `src/lib/`         : Third-party client setups (Axios instance, React Query client).
- `src/pages/`       : View pages mapped directly to application routing.
- `src/services/`    : Centralized global API communication layer.
- `src/utils/`       : Pure utility helper functions (formatters, validators).

## 2. Feature Module Blueprint
When generating a new module inside `src/features/`, only create a flat sub-folder structure containing exactly these two directories to prevent layer overlapping:
1. `src/features/[feature-name]/components/` : Feature-specific UI presentation components.
2. `src/features/[feature-name]/hooks/`      : Feature-specific custom hooks managing local state or wrapping React Query (`useQuery`/`useMutation`).

## 3. Vercel Best Practices Alignment Rules
When writing boilerplate code during scaffolding, enforce these rules from `@vercel-react-best-practices`:
- **Separation of Concerns**: Never write API calls or inline `useEffect` fetching directly inside UI components. Data fetching logic must live inside feature hooks or global services.
- **No Barrel Files (index.ts)**: Do not generate centralized `index.ts` files at the feature root. Force explicit path imports to optimize tree-shaking and bundle sizes.
- **Lazy Loading Readiness**: Code the main view file in `src/pages/` as a standard functional component with a default export to ensure seamless integration with `React.lazy()`.

## 4. Execution Workflow (`/scaffold-feature`)
Upon receiving the command `/scaffold-feature [feature-name]`, execute this automated workflow:
1. Create `src/features/[feature-name]/components/`.
2. Create `src/features/[feature-name]/hooks/`.
3. Generate a boilerplate React Query hook at `src/features/[feature-name]/hooks/use[FeatureName]Data.ts` handling `isLoading` and `error` states.
4. Generate a UI template component at `src/features/[feature-name]/components/[FeatureName]List.tsx` consuming that hook.
5. Generate a layout-wrapped view page file at `src/pages/[FeatureName]Page.tsx`.
