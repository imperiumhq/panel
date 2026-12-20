# Imperium design guide

How the Imperium panel looks, feels and moves. Read this before you change anything people see. When this guide and a habit, a library default or another project's style disagree, this guide wins.

The colour tokens live in `src/style.css`. The shared controls live in `src/components/ui` and `src/shell/ui`. Use them before you build anything new.

## 1. The feel

- **Sleek, minimal and quiet.** We borrow patterns from [designs.here](https://designs.here/designs/) (buttons, modals, checkbox, menus, the notch navbar, dot matrix) before inventing anything.
- **Familiar, but our own thing.** People coming from Pterodactyl should find their way around straight away, but the panel must never read as a Pterodactyl reskin. See [identity.md](identity.md) for the structure and the words we use.
- **No generated-looking design.** No glows, decorative dials, fake 3D, gradient blobs, topographic lines, noise for its own sake or fake UI in heroes.
- **Well spaced, never crowded, never empty.**
- **Smallest change that fixes it.** When something is wrong, fix that thing. Don't redesign around it.

## 2. Never ship

Pull requests that add any of these will be asked to change:

- Glow of any kind: on buttons, logos, prices or hover.
- Eyebrow text (small uppercase or mono labels above headings).
- Pills, badges or chips inside cards and boxes. Use plain text.
- Chip rows, for example quick-command chips under a console.
- Dashed "add" buttons.
- Tinted or coloured fill boxes for alerts and banners. Use the plain sheet, a hairline and a small coloured icon.
- Filled icon tiles behind list items.
- Borders, rings or tiles around game logos. Show logos bare.
- Silhouetted, greyscaled, inverted or colour-filtered logos. Real logos, in their real colours.
- Muted grey text for things people need to read. Body text uses `ink-2` at the lightest.
- Heavy or big soft shadows on cards and previews. One hairline ring instead.
- Hover lift on cards. Nothing moves on hover.
- Entrance and scroll-reveal animations.
- Captions under a tab switcher.
- Decorative dials, analog clocks, radial 24 hour charts and flip-digit countdowns.
- Near-empty sheets, like a full-width card holding one number. Fold small stats into an existing surface.
- A native `<select>`. Always use the custom `Select`.
- Code comments. None, anywhere in the code.
- Mac overscroll rubber-banding (`overscroll-behavior: none`).
- Treating Imperium as a Minecraft panel. It runs every game, so copy, examples and defaults must not assume Minecraft.
- Em dashes, in copy, docs or code strings. Use a plain hyphen "-" with spaces, or rewrite the sentence.

## 3. Colour

Light mode comes first, and both themes must always work.

| Token | Light | Dark |
| --- | --- | --- |
| accent | `#2563ff` | `#2563ff` |
| accent-deep | `#1647d6` | `#1647d6` |
| ground (raised surfaces) | `#ffffff` | `#161615` |
| page | `#fbfbfa` | `#0f0f0e` |
| surface | `#f7f7f6` | `#141413` |
| well | `#f0f0ee` | `#1f1f1d` |
| line (hairline) | `#e7e7e4` | `#262624` |
| edge | `#d6d6d2` | `#34342f` |
| ink | `#171717` | `#ededeb` |
| ink-2 | `#5c5c5c` | `#a3a3a0` |

- Blue is the only brand colour. Colour carries meaning (status, identity), never rank.
- Dark mode is a warm near-black, not blue.
- Mobile `theme-color` follows the theme: `#fbfbfa` light, `#0f0f0e` dark.
- Scrollbars use the theme: `scrollbar-color: var(--color-edge) var(--color-page)`.
- Dropdowns, menus and modals use theme tokens, never hard-coded colours.
- The accent is a Customize option and a branding setting, so never assume it is blue in code.

## 4. Type

- **Geist** for the interface, **Geist Mono** for code, IDs and machine values. Other fonts, including a dyslexia-friendly one, are Customize options.
- Headings: tight tracking (-0.035em to -0.04em) and `text-wrap: balance`. Paragraphs and list items: `text-wrap: pretty`.
- One weight carries the hierarchy. Size and ink steps do the rest. No bold for emphasis.
- Body text 14 to 16px.
- Copy: short sentences and plain words. Sentence case labels, never Title Case.

## 5. Buttons and controls

Controls should feel tactile: flat, with a crisp edge and a small press.

- **Primary:** flat accent fill, white text, no border, a 1px ring in the surface colour plus a 1px drop. Hover goes to accent-deep. One primary per surface.
- **Dark primary:** ink fill with ground text. Hover mixes 7% toward the text colour.
- **Secondary:** white with `0 1px 2px rgb(23 23 23/.12), 0 0 0 1px rgb(23 23 23/.08)`. In dark mode, a `#232321` fill, a 0.5px `#3d3d38` outline and a black 1px drop. Hover goes one step up.
- No gradients, lit top edges, inset highlights or text shadows on buttons.
- **Press:** `scale(.97)` for buttons, `.99` for wide rows and `.94` for small icon buttons, over 150ms on `cubic-bezier(.23,1,.32,1)`.
- **Hover:** colour only, 150ms. Nothing slides or nudges.
- **Focus:** a visible 2px outline with a 2px offset on every control.
- **Copy buttons:** the tick shows on click, before the clipboard answers, and reverts at once if it fails. No toast for a copy. Copyable text (SFTP details, addresses) copies on click and shows the pointer cursor.
- **No double actions.** Every action that changes state goes through `src/lib/guard.ts`, so a double click can't delete twice or skip a step.
- **Checkbox:** `shell/ui/Check.vue`. **Radio:** `shell/ui/RadioDot.vue`. **Select and time picker:** `components/ui/Select.vue` and `components/ui/TimePicker.vue`.
- Customize can remove borders from inactive buttons and inputs. Turning that on must not recolour anything else.

### Switchers

Every segmented control, tab strip and side menu uses the glide (`src/lib/glide.ts`, used by `Seg`, the theme switch and the Settings menu; the sidebar uses `src/lib/side-glide.ts`):

- A white selected chip slides to the chosen item: transform, width and height over 380ms on `cubic-bezier(.32,.72,0,1)`. Fades take 180ms.
- Before you click, a faint shade (ink at 5%) follows the mouse between items. It appears in place when the mouse first enters, then slides. Mouse only, never touch.
- Pressing squeezes the chip to `.96`.
- No animation on page load. Reduced motion fades instead of sliding.
- Customize, Motion, Switchers offers Glide (the default), Slide and Instant.

## 6. Surfaces and layering

- **Sheet:** ground fill, radius 16, and a hairline ring (`0 0 0 1px var(--color-line)`). No other shadow.
- **Frame and raised sheet:** a soft tray around a white sheet, for modals and editors.
- **Modals:** soft frame, raised sheet, filled inputs, and a tinted footer with the secondary button on the left and the primary on the right. Use a confirm modal for destructive or slow actions.
- **Cards never have content touching their bottom edge.** A card that holds a margined inset needs `display: flow-root`.
- **Hairlines** for structure. No double borders.
- **Toasts:** `components/ui/Toasts.vue`. Inline edits use an undo toast instead of a modal.
- **Skeletons** for slow loads. Page transitions are a Customize option and must never feel janky.

## 7. Motion

- Motion needs a reason. The more often something is seen, the less it moves.
- A strong ease-out (`cubic-bezier(.23,1,.32,1)`) for anything the user caused.
- Exits are faster than entrances. Animate transform and opacity only. Never `transition: all`.
- Always ship a reduced-motion path.
- Good motion: an icon that morphs, a copy button that resizes smoothly, the sidebar background gliding between items, the switchers above.
- Bad motion: entrance and scroll reveals, hover lift, floating or bobbing logos, sweeping lines and shine effects.

## 8. Icons

- The icon set is a Customize option: Lucide, Tabler, Phosphor, Solar, Heroicons, Iconoir, MingCute, Hugeicons, Font Awesome solid and regular, and Reicon filled. New icons go through the role list in `scripts/icons.mjs`, so every set has a match.
- Use real marks over generic icons: game logos, loader and framework logos, OS and runtime logos. Show a server's own icon when it has one.
- No border or background around icons.
- Notifications use an icon, not a red dot.

## Before you open a pull request

1. Check light **and** dark mode.
2. Check it at 390px wide.
3. Look at a screenshot at 2x zoom: seams, double borders, misaligned icons, wrapping text, clipped borders, things touching card edges.
4. Run it against section 2.
5. Put before and after screenshots, light and dark, in the pull request.
