---
name: kltn-ui-generator
description: Builds responsive dashboard UI in React using Tailwind CSS, shadcn/ui, and Recharts, following the Industrial University of Ho Chi Minh City (IUH) brand identity and the DashStack layout (sidebar + header + card grid). Use this whenever the user asks to build a dashboard, admin panel, data table, chart, or any screen for the IUH KLTN (initiative/sáng kiến management) system, or more generally whenever they mention shadcn/ui, Recharts, or a sidebar+header layout together with Tailwind. Trigger even on vague asks like "make this page look like a real dashboard" or "add a status chart here" — the brand colors and layout conventions below are the default answer to those.
---

# UI/UX Development (Vite + Tailwind CSS + shadcn/ui + Recharts)

The goal is a UI that looks intentionally branded, not like an unstyled Tailwind default — every screen should read as clearly IUH's system, not a generic admin template with a logo swapped in.

## 1. Color system

Extend `tailwind.config.js` with these tokens instead of using raw hex values inline — that way a future rebrand is a one-line change, not a find-and-replace across every component:

| Token | Hex | Use |
|---|---|---|
| `iuh-blue` (primary) | `#21409A` | Sidebar, header, primary buttons, emphasized text |
| `iuh-yellow` (secondary) | `#FDB924` | Icons, badges, secondary actions |
| `surface` | `#FFFFFF` | Card backgrounds, main content area |
| `status-sky` | `#8ED8F8` | Neutral/info chart segments |
| `status-approved` | `#75C7A3` | "Passed / Approved" |
| `status-pending` | `#FFE293` | "Pending" |
| `status-rejected` | `#F5A3A3` | "Failed / Rejected" — pick a red that's visibly distinct from `status-pending` at a glance, since these two are the ones users scan for fastest |

`assets/tailwind.config.snippet.js` has this pre-wired — merge its `theme.extend.colors` block into the project's config rather than retyping the hex values each time.

## 2. Component libraries and what each one is for

- **shadcn/ui** (Radix + Tailwind) for interactive primitives — dialogs, dropdowns, form controls. It's chosen specifically because components are copied into the repo and stay fully customizable, unlike a packaged UI kit; don't fight that by wrapping every shadcn component in another abstraction layer.
- **`@tanstack/react-table`** + shadcn's table components for any data table. Pagination renders at the bottom and — same as the API-integration skill's list hooks — the page/limit state should come from the hook, not be re-implemented in the component.
- **Recharts** for charts:
  - Donut chart for status distribution (approved/pending/rejected split) using the status colors above.
  - Line or bar chart for yearly trends.
  - Turn off animation (`isAnimationActive={false}`) — on a dashboard that's re-rendered often (e.g. on every poll/refetch), animated re-mounts are more distracting than helpful, not a performance nicety.
  - Wrap every chart in a `ResponsiveContainer` so it fills its parent instead of hardcoding pixel widths.

## 3. Layout (DashStack reference)

```
┌─────────────┬──────────────────────────────────────────┐
│  IUH logo    │  HỆ THỐNG QUẢN LÝ SÁNG KIẾN    🔔  👤▾  │  ← header, bg iuh-blue, white text
├─────────────┼──────────────────────────────────────────┤
│ Dashboard    │  ┌────┐ ┌────┐ ┌────┐ ┌────┐             │
│ My Initiatives│ │card│ │card│ │card│ │card│  ← grid-cols-4 stat cards
│ Create New   │  └────┘ └────┘ └────┘ └────┘             │
│  (active =   │  [ donut chart ]   [ bar chart ]         │
│   iuh-blue)  │  [ data table with pagination ]          │
└─────────────┴──────────────────────────────────────────┘
```

- **Sidebar**: IUH logo at top — use the white-on-transparent logo variant if the sidebar background is `iuh-blue`, the standard color logo if it's on white. Nav items use `iuh-blue` to mark the active route (background tint or left border, not just text color, so it's readable at a glance).
- **Header**: system name + notification bell + profile dropdown, `iuh-blue` background with white text/icons for contrast.
- **Content area**: `grid-cols-4` for the top stat cards on desktop, collapsing to fewer columns on small screens rather than shrinking cards unreadably — Tailwind's `grid-cols-2 md:grid-cols-4` pattern handles this. Use `rounded-lg`/`rounded-xl` and `shadow-sm` on cards for the soft, modern depth the DashStack reference has, and keep spacing generous (`p-6`, `gap-6`) rather than dense — a cramped dashboard reads as unfinished even with the right colors.

## Reference files

- `assets/tailwind.config.snippet.js` — the IUH color tokens pre-added to `theme.extend`
