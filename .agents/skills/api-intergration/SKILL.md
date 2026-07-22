---
name: api-integration
description: Wires up API data-fetching and client state for a React app using Axios, TanStack Query (React Query), and Zustand, generating typed request/response interfaces from an OpenAPI/Swagger doc, DTOs, or a described endpoint. Use this whenever the user wants to connect a frontend to a backend — asks to "call this API", "fetch this endpoint", "add pagination to this table", "hook up auth/login", pastes an api-docs.json or Swagger spec, or asks where API calls or global UI state should live. Trigger even if they only mention React Query, Zustand, or Axios by name without describing the full task, since those libraries signal this exact workflow.
---

# API Integration (Axios + React Query) and Client State (Zustand)

The core idea to hold onto: **server state and client state are different problems and mixing them causes bugs.** Server state (data that lives on a backend and can go stale) belongs in React Query. Client state (a toggle, the logged-in user, a modal open/closed) belongs in Zustand. If you're tempted to put fetched API data into a Zustand store "for convenience," that's the signal to stop — you'll end up manually reimplementing caching, loading states, and refetch-on-focus that React Query already does for you.

## 1. Type everything before writing calls

Before writing a single API function, read the provided `api-docs.json` / Swagger spec / DTO description and generate the TypeScript interfaces for every request body and response shape first. Writing the types first — rather than inline in the function — catches shape mismatches early and gives autocomplete to every hook that consumes them later. Put these in `features/<feature>/types/index.ts` (see `kltn-scaffolder` skill for the folder structure).

## 2. Axios client (`src/lib/api.ts`)

Use `assets/api-client.template.ts` as the starting point rather than writing the interceptor logic from scratch — token attachment and 401-handling are easy to get subtly wrong (e.g. forgetting to skip the Authorization header on the refresh-token call itself, which causes infinite retry loops). Copy it in and adjust the base URL / token source to match the project's auth setup:

- The request interceptor attaches `Bearer <token>` from the Zustand auth store (never `localStorage` directly — read it through the store so token refreshes propagate everywhere).
- The response interceptor catches `401` to trigger a refresh-or-logout Zustand action, and shows a toast for other `4xx`/`5xx` errors so failures are never silent.

## 3. Custom hooks — never call Axios from a component

Every API call is wrapped in a React Query hook; components only ever import the hook, never `api.get(...)` directly. This keeps loading/error handling consistent and makes it trivial to swap the implementation later (e.g. adding optimistic updates) without touching any UI. Use `assets/query-hook.template.ts` as the pattern for both a list hook (with pagination) and a mutation hook:

- List hooks (`useGetInvoices`) return `{ data, isLoading, isError, page, setPage, limit, setLimit }` — pagination state lives inside the hook, not scattered across the component.
- Mutation hooks (`useCreateInvoice`) call `queryClient.invalidateQueries` on success so lists refresh automatically instead of requiring a manual refetch.

## 4. Zustand store — slice pattern once it grows

For a single small store, one file is fine. Once you have more than ~2-3 unrelated concerns (auth, theme, sidebar-collapsed), split into slices — a monolithic store becomes hard to reason about and every consumer re-renders on unrelated changes if selectors aren't used carefully. See `assets/zustand-slice.template.ts` for the slice-composition pattern (each slice is its own file exporting a creator function, combined in `store/index.ts`).

Always read from the store with a selector (`useAppStore(s => s.user)`), not by destructuring the whole store — this is what actually gives you the re-render-only-on-change behavior Zustand is chosen for.

## Reference files

- `assets/api-client.template.ts` — Axios instance with auth + error interceptors
- `assets/query-hook.template.ts` — paginated list hook + mutation hook pattern
- `assets/zustand-slice.template.ts` — slice-pattern store composition
