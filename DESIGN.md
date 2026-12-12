# DESIGN.md: Access control console

Adapted from the ERP design reference:
https://github.com/AghnatHs/some-design-emdi/tree/main/erp

## Purpose

This is operational software. People use it all day to manage access and prevent mistakes.

- **Audience:** the repeat operator who handles the same task many times.
- **Emotion:** quiet competence. Oriented, not impressed.
- **Leading words:** dense, signal, record, module, skeleton, queue.
- **Principles:** density before whitespace. Tables are the main interface. Keyboard-first data entry. Predictable before clever. One way to do a thing. Every screen states its actions in order.

## Look

The interface looks like a well-run ledger. Use white surfaces, hairline borders, one accent, and more rows than expected.

Do not add a click, a scroll, or a moment of "where is that button". Predictability is the product. Delight is not a goal.

## Tokens

Tokens live once in `@theme` in `apps/web/src/styles.css`. Shared atoms live in `@layer components`. Do not hardcode a color or pixel value in a class.

```css
@theme {
  --color-brand-30: #0a4a82;
  --color-brand-60: #115ea3;
  --color-brand-70: #0f6cbd;
  --color-brand-140: #b4d6fa;
  --color-brand-150: #cfe4fa;
  --color-brand-160: #eff6fc;
  --color-fg-1: #1b1b1b;
  --color-fg-2: #424242;
  --color-fg-3: #616161;
  --color-fg-4: #8a8a8a;
  --color-fg-disabled: #bdbdbd;
  --color-surface-1: #ffffff;
  --color-surface-2: #fafafa;
  --color-surface-3: #f3f3f3;
  --color-surface-4: #f0f0f0;
  --color-surface-5: #ebebeb;
  --color-surface-hover: #f5f5f5;
  --color-surface-selected: #eff6fc;
  --color-stroke-1: #d1d1d1;
  --color-control-stroke: #767676;
  --color-stroke-2: #e0e0e0;
  --color-stroke-3: #ededed;
  --color-neutral-fg: #525252;
  --color-neutral-bg: #f0f0f0;
  --color-neutral-bd: #e0e0e0;
  --color-warning-fg: #835c00;
  --color-warning-bg: #fff4ce;
  --color-warning-bd: #f7e39b;
  --color-success-fg: #0e6b0e;
  --color-success-bg: #f1faf1;
  --color-success-bd: #dff6dd;
  --color-danger-fg: #b10e1c;
  --color-danger-bg: #fdf3f4;
  --color-danger-bd: #f1bbbc;
  --color-danger-hover: #8f0b16;
  --color-info-fg: #0f6cbd;
  --color-info-bg: #eff6fc;
  --color-info-bd: #cfe4fa;
}
```

**Accent:** use `brand-70` for primary actions, links, active navigation, focus, and selection. Use `brand-60` on hover and `brand-30` on press. Use `brand-160` for the active background.

**Secondary:** use a neutral surface. Use `bg-surface-1 border-control-stroke text-fg-1`. Do not add a second chromatic accent.

**Text:** use `fg-1` for primary text. Use `fg-2` for body text. Use `fg-3` for muted text. Use `fg-4` for placeholders.

**Surfaces:** use `surface-1` for panels. Use `surface-2` for table headers. Use `surface-3` for the page. Use `surface-hover` for hover. Use `surface-selected` for a selected row.

**Strokes:** use `control-stroke` for inputs. Use `stroke-2` for panel borders. Use `stroke-3` for row dividers.

**Status tones:** use neutral, warning, success, danger, or info. Map every new state to one of these tones. Do not invent a sixth tone.

Status is a badge with text. Color supports the label. Color never replaces the label.

## Typography

Use only `font-normal` and `font-semibold`. Use `font-medium` only for small tags.

- Page title: `text-title font-semibold`.
- Section title: `text-section font-semibold`.
- Body: `text-body text-fg-2`.
- Label: `text-label font-semibold`.
- Hint or error: `text-caption text-fg-3` or `text-danger-fg`.
- Table header: `text-[11px] font-semibold uppercase tracking-[.04em] text-fg-3`.
- Numeric values and IDs: `font-mono tabular-nums`.
- Prose width: `max-w-[80ch]`.
- Long table cells: `truncate`.

## Layout

- App bar: `h-12`, sticky, `border-b border-stroke-2`.
- Sidebar: `w-[232px]`, sticky on desktop.
- Page: `max-w-[1440px]`, `p-4 lg:px-5 lg:pb-8`.
- Table header: `h-[34px]`.
- Table row: `h-9`.
- Control: `h-8` on desktop. Use `min-h-11` below `lg`.
- Use the default 4px spacing scale.
- Use one column for forms.
- Use a summary grid for records:
  `grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-px bg-stroke-2`.

## Components

Use these shared atoms from `styles.css`. Add layout utilities at the call site only.

- `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`, `.btn-danger-outline`.
- `.field`.
- `.badge` and the five tone classes.
- `.tag`.
- `.panel`.
- `.nav-link`.
- `.data-table`.
- `.summary-grid`, `.summary-cell`, `.summary-label`, `.summary-value`.
- `.skeleton`.

Rules:

- Buttons and inputs use `rounded-md`. Never use a pill button.
- Panels and tables use `rounded-md` and a border. Do not add a shadow.
- Use a shadow only for a floating overlay.
- Hover changes the surface color or one accent step. Do not scale, translate, or lift.
- Focus uses a visible 2px `brand-70` outline.
- Disabled controls use `opacity-50` and `cursor-not-allowed`.
- Loading uses a skeleton that matches the real columns. Do not use a spinner.
- Errors appear inline, next to the field. Errors say what failed and what to do.
- Use one primary button per screen.
- Primary button labels start with a verb and an object.
- Icon-only buttons are not allowed for primary actions.

## Page patterns

Every module reuses these patterns. Do not invent a new one.

- **List:** breadcrumb, title and count, top-right primary action, toolbar, table, footer.
- **Detail:** breadcrumb, title and status, actions, summary grid, sections, collapsed history.
- **Form:** breadcrumb, title, one column, grouped sections, sticky footer with cancel and save.
- **Empty:** one line and one action.
- **Loading:** skeleton table with real column widths.
- **Error:** inline message and one retry action.

## Navigation

- Group sidebar links by module.
- Use noun labels.
- Use two levels at most.
- The active link uses `bg-brand-160 text-brand-30 font-semibold`.
- Hide links that the user cannot open.
- Below `lg`, the sidebar becomes a drawer. Use a menu button with `aria-expanded`.

## Mobile

- Below `lg`, buttons, fields, and navigation links have a 44px minimum height.
- Page headers stack.
- Tables scroll horizontally inside a frame.
- Forms use one column.
- Actions wrap and stay visible.
- Test at 320, 390, 768, 1024, and 1440.
- No horizontal page overflow.

## Do not

- Do not use cards where the content is tabular.
- Do not add gradients, heroes, illustrations, or decorative shadows.
- Do not add a second accent.
- Do not color text unless it is status, a link, or a primary action.
- Do not use arbitrary colors when a token exists.
- Do not hide filters or sorting in a modal.
- Do not animate longer than 150ms.
- Do not use a spinner as a loading state.
- Do not use a serif display face. This is a tool, not a marketing page.
