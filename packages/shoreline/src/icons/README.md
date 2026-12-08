# Icons

Shoreline ships two icon sets with the same names.

| Set | Folder | Entry | Used by |
|-----|--------|-------|---------|
| Phosphor | `phosphor/` | `@vtex/shoreline/icons/phosphor` | Sunrise |
| Material | `material/` | `@vtex/shoreline/icons/material` | Horizon |

The icons at the root of this folder (`alarm.tsx`, ...) are generated wrappers. They render Phosphor or Material depending on `ThemeProvider` and are exported from `@vtex/shoreline`. Do not edit them.

Mixing the root import and a fixed entry in one app ships two copies of those icons.

## Sizes

| Set | Base | Fill | Small |
|-----|------|------|-------|
| Phosphor | 20px | 20px | 16px |
| Material | 18px | 18px | 16px |

`IconLarge` (20px, Material) is a later follow-up.

## Attribute contract

- Base icon: `data-sl-icon`
- Small icon: `data-sl-icon-small`
- Fill icon: only `data-sl-icon-fill`

## Material style

Outlined, weight 400, optical size 20. Small icons use weight 500 drawn at 16. Fill icons use FILL 1. Exceptions: `TrendUpFill` is Sharp; `Ticket` and `Trash` have no matching Material symbol.

17 icons exist only in the Material set (group `ai-workspace` in `reference.json`). They have no Phosphor drawing, so `@vtex/shoreline` exports them as they are: Material under every theme. `@vtex/shoreline/icons/phosphor` does not list them. These icons are expected to get a Phosphor drawing later. When that happens the root export starts following the theme, so Sunrise apps that use one of them see a different drawing: ship it as a minor release and say so in the changelog.

## Adding an icon

1. Run `pnpm create:icon` (or `pnpm create:icon-variant` for Small and Fill) and draw the Phosphor icon in `phosphor/<name>.tsx`.
2. Add the Material drawing to `material/reference.json` (group `shoreline`; `ai-workspace` for Material-only icons).
3. Run `pnpm --filter @vtex/shoreline generate:icons`. It validates that both sets have the same names before writing anything, generates `material/`, the root wrappers, `icons/index.ts` and the icon block of `src/index.ts` (between the `generated-icons` markers, which is what exports the icon from `@vtex/shoreline`), and formats them with Biome.
4. Commit everything the generator changed. Do not edit the generated files or the marked block by hand.

## Extracting the Material reference

`reference.json` comes from the Horizon icon reference page. Run `src/scripts/icons/extract-material-reference.js` in the page console and save its output to `material/reference.json`.

## License

The Material icons are derived from [Material Symbols](https://fonts.google.com/icons) by Google, licensed under the Apache License, Version 2.0. See `THIRD_PARTY_NOTICES.md` in the package root.

## Several copies of the package

The theme context lives in a global registry (`Symbol.for('@vtex/shoreline.theme-context')`), so every copy of `@vtex/shoreline` that includes it shares one context: a `ThemeProvider` from one copy reaches the icons of another (another version, or the CJS build next to the ESM one). Copies that predate the theme feature have no context and keep drawing Phosphor.
