---
name: ui-ux-design
description: Design or redesign user-facing UI before and while building it - user goals and flows, layout, spacing, typography, color and light/dark themes, design-system components, responsive behaviour, UI states, accessibility and microcopy. Use when creating a new screen or component, changing a layout or visual style, or when the user asks for UI/UX or design work. For checking finished UI, use ui-verify.
---

# UI/UX design

Design from the user's task outward, reuse what the project already has, and make every decision checkable. This skill shapes the work; `ui-verify` proves it.

## When not to use it

- Pure logic, API or data changes with no visible effect.
- Verifying UI that is already built: use `ui-verify`.
- Branding, logos or illustration: ask the human for assets instead of inventing them.

## Steps

1. **Understand the task.** Who uses the screen, what they are trying to finish, on which devices, and what counts as success. Ask when a missing answer would change the layout or flow; otherwise state your assumption and continue.
2. **Read what exists.** Find the design system or component library, theme tokens (CSS variables, Tailwind config, theme files), existing screens with a similar job, and any design reference (Figma link, screenshot, spec). Match them. A new pattern needs a reason.
3. **Sketch the flow and structure.** List the steps the user takes, the screens or sections, and the one primary action on each. Put the most important content and action first in reading order. Write this as a short outline before code.
4. **Layout.** Use the project's grid or container widths. Design mobile first, then widen: decide what stacks, what moves to a sidebar and what hides behind a menu at each breakpoint. Keep alignment consistent; avoid fixed heights that clip translated or user-generated text.
5. **Spacing.** Use the project's spacing scale (often multiples of 4px or 8px). Related items sit closer than unrelated ones; do not invent one-off values.
6. **Typography.** Use the project's type scale and fonts. Body text is usually 16px or larger; keep lines readable (roughly 45-75 characters); one `h1` per page and headings in order, because they are also the page outline for screen readers.
7. **Color and themes.** Use theme tokens, never hard-coded colors that bypass the theme system. If the project supports light, dark and system themes, design every new surface for all of them: backgrounds, text, borders, focus rings, icons, shadows and images. Do not use color as the only signal (add text or an icon). Target WCAG 2.2 AA unless the project says otherwise: 4.5:1 contrast for normal text, 3:1 for large text and for UI parts such as borders of inputs and focus indicators.
8. **Components.** Prefer the design system's components over new ones. When a new one is needed, give it the same API style, variants and states as its neighbours, and use semantic HTML first (`button`, `a`, `label`, `nav`, `dialog`); add ARIA only where HTML is not enough.
9. **States.** Design loading, empty, error, success and disabled states, not only the happy path. Empty states explain what will appear and how to start; errors say what happened and what to do next, next to the field or action they concern.
10. **Interaction and motion.** Every interactive element has hover, focus-visible, active and disabled styles; focus is never removed without a visible replacement. Targets are at least 24x24 CSS px (WCAG 2.2 AA), and about 44px for primary actions on touch screens. Keep motion short and purposeful, and respect `prefers-reduced-motion`.
11. **Content.** Labels say what a control does ("Save changes", not "Submit"). Use the user's words, sentence case and consistent terms. Plan for longer translations and for right-to-left layout if the project supports those locales.
12. **Performance.** Size and lazy-load images, reserve space for media to avoid layout shift, and avoid large client-side libraries for small effects.
13. **Hand over to verification.** Run `ui-verify` on the result (breakpoints, states, themes, keyboard, accessibility) and report each check as PASS, FAIL, NOT RUN or BLOCKED.

## Output

Before or with the code, give a short design note:

- the user goal and flow in a few lines;
- the layout per breakpoint;
- the components reused and any new ones, with reasons;
- the states covered;
- assumptions and open questions for the human.

## Limits

- You cannot see the screen unless a browser or screenshot tool is available; without one, say so and leave visual checks NOT RUN for the human.
- Do not claim a design is accessible because an automated scan passed; keyboard and screen-reader checks are still needed.
- Do not change the design system, theme tokens or shared components beyond the task without the human's approval.

## Done when

The design note exists, the UI uses the project's tokens and components, every state and supported theme is designed, accessibility targets are met by design, and `ui-verify` has been run or its checks are honestly marked NOT RUN.
