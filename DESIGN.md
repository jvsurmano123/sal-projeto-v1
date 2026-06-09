---
name: "Wibify"
colors:
  primary: "#c9e265"
  secondary: "#1c1a16"
  tertiary: "#e8e2d3"
  neutral: "#18181b"
  surface: "#080706"
  text: "#fafafa"
  text-muted: "#9a9994"
  border: "#ffffff"
  error: "#f9423d"
  success: "#00c0a5"
typography:
  display-hero:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 9vw, 7rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.05em"
    features: "'ss01', 'ss02'"
  display-large:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 5vw, 4rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    features: "'ss01', 'ss02'"
  section-heading:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "clamp(2.15rem, 11vw, 3.25rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
    features: "'ss01', 'ss02'"
  subheading-large:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.025em"
    features: "'ss01', 'ss02'"
  subheading:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.025em"
    features: "'ss01', 'ss02'"
  body-large:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "0em"
    features: "'ss01', 'ss02'"
  body:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
    features: "'ss01', 'ss02'"
  body-small:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
    features: "'ss01', 'ss02'"
  button:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "-0.02em"
    features: "'ss01', 'ss02'"
  button-small:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0em"
    features: "'ss01', 'ss02'"
  link:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "0em"
    features: "'ss01', 'ss02'"
  caption:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.012em"
    features: "'ss01', 'ss02'"
  caption-small:
    fontFamily: "Switzer, system-ui, sans-serif"
    fontSize: "0.66rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.035em"
    features: "'ss01', 'ss02'"
  code-body:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
    features: "'ss01', 'ss02'"
  serif-accent:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "inherit"
    fontWeight: 400
    lineHeight: "inherit"
    letterSpacing: "-0.025em"
    features: none
rounded:
  none: "0px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  "2xl": "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  "2xl": "32px"
  "3xl": "48px"
preview_tokens:
  button_primary_bg: "#18181a"
  button_primary_text: "#fafafa"
  button_primary_border: "#18181a"
  button_secondary_bg: "transparent"
  button_secondary_text: "#fafafa"
  button_secondary_border: "#3a3a3a"
  button_tertiary_text: "#c9e265"
  surface_bg: "#080706"
  card_bg: "#13110e"
  text: "#fafafa"
  text_muted: "#9a9994"
  border: "#3a3a3a"
  accent: "#c9e265"
  button_radius: "9999px"
  card_radius: "24px"
  input_radius: "0px"
components:
  button-primary:
    bg: "#18181a"
    text: "#fafafa"
    border: "transparent"
    radius: "9999px"
    padding: "0.85rem 1.4rem"
    font: "0.875rem Switzer weight 500, 'ss01'"
    hover_bg: "#18181a"
  button-primary-hover:
    bg: "#18181a"
    text: "#fafafa"
  button-secondary:
    bg: "transparent"
    text: "#fafafa"
    border: "#3a3a3a"
    radius: "9999px"
    padding: "1rem 1.85rem"
    font: "0.875rem Switzer weight 500, 'ss01'"
  button-ghost:
    bg: "transparent"
    text: "#9a9994"
    border: "transparent"
    radius: "0px"
    padding: "0.05rem 0.15rem"
    font: "0.7rem Switzer weight 400, 'ss01'"
  card:
    bg: "#13110e"
    border: "#ffffff"
    radius: "24px"
    shadow: "inset 0 1px #ffffff0a, 0 24px 48px -32px #000c"
    padding: "2rem 1.75rem"
  input-text:
    bg: "transparent"
    text: "#fafafa"
    border: "#ffffff"
    radius: "0px"
    padding: "0.75rem 0.9rem"
    focus_border: "#c1e64d"
    font: "0.7rem Switzer weight 400, 'ss01'"
  badge-default:
    bg: "#1c1a16"
    text: "#c8c7c2"
    border: "transparent"
    radius: "9999px"
    padding: "0.32rem 0.6rem"
    font: "0.74rem Switzer weight 600, 'ss01'"
  nav-header:
    bg: "#0a0a0b"
    text: "#fafafa"
    border_bottom: "#ffffff"
    backdrop_filter: "blur(24px) saturate(140%)"
    height: "auto"
---

## 1. Visual Theme & Atmosphere

Wibify is a digital design studio from Bocholt, Germany, and its website embodies the studio's own aesthetic philosophy: dark, glassy, and meticulously crafted. The site renders in a deep dark mode — a near-black warm base (`#080706`) that reads as charcoal rather than pure black, giving every surface a tactile, warm underglow. Against this darkness, the brand's signature lime-chartreuse signal color (`#c9e265`) acts as the single point of chromatic energy: it appears in the brand mark, link hovers, badges, and interactive accents, never dominating but always anchoring.

The typographic voice is Swiss-modernist via Switzer, a neo-grotesk with geometric precision. Every text block carries OpenType features `"ss01"` and `"ss02"` — stylistic alternates that refine the grotesk geometry with humanist warmth. Italic emphasis uses Instrument Serif, a high-contrast Didone serif that injects editorial sophistication into section subheads and pull quotes. The pairing of Switzer's rational clarity with Instrument Serif's calligraphic flourish is the brand's single most distinctive visual choice.

Surface treatment is unapologetically glassy. The navigation pill, cards, and CTAs all carry `backdrop-filter: blur()` with saturate boosts, translucent backgrounds (`rgba` or hex-with-alpha), and inset white highlight shadows that simulate light catching the edge of frosted glass. The entire interface reads as layers of dark glass stacked on a dark base, with the lime signal color as the light source bleeding through.

Typography personality is weight-modulated rather than size-modulated: headlines are set at weight 800 (extra-bold) with tight negative tracking (`-0.05em`), body at weight 400, and links at weight 600. Weight, not color, carries the hierarchy. The tracking philosophy is tight-and-loose: display sizes track negative, body tracks neutral, and tiny labels track slightly positive for legibility.

**Key Characteristics:**
- Dark glass surfaces with backdrop-blur and saturate on every elevated layer
- Lime-chartreuse (`#c9e265`) as the sole chromatic accent — everything else is warm grayscale
- Switzer neo-grotesk with ss01/ss02 OpenType features enabled globally
- Instrument Serif italic for editorial contrast moments
- Pill-shaped navigation and primary CTAs (9999px radius)
- Inset white highlights on card and button shadows — the "glass edge" effect
- Very roomy spacing with generous padding across all component surfaces
- Transparency-as-material: borders, backgrounds, and shadows all use alpha rather than opaque hex
- Single-developer studio voice — the site feels personal, not corporate
- High radius on cards (24px) but flat (0px) on inputs — intentional surface contrast

## 2. Color Palette & Roles

### Primary

Wibify's brand identity color is lime-chartreuse, not the shadcn primary. The CSS variable `--signal` holds the canonical brand lime:

- **Signal / Brand Lime** (`#c9e265`): `--signal`. The brand's visual signature. Appears in the brand mark dot (nav), link hover states, interactive badges, selection highlight, and decorative dot shadows. Used sparingly as an accent — never as a background fill. 76 references, the highest non-structural token.
- **Primary (shadcn)** (`#c1e64d`): `--primary`. shadcn/ui component primary slot — slightly greener than the brand signal. Used for Radix primitive states (focus rings, checked states, progress). 7 direct references, plus inherited via `--ring`.
- **Primary Foreground** (`#13110e`): `--primary-foreground`. Dark text that sits on the primary fill — inverted from the brand lime.

### Brand & Dark

The entire site is a dark-mode surface. There is no light theme variant — the `:root` and `.dark` selectors share the same values.

- **Background** (`#080706`): `--background`. Near-black with warm red undertones. This is the deepest surface. 22 references.
- **Card** (`#13110e`): `--card`. Slightly elevated warm dark. 0 direct references (used via shadcn component primitives).
- **Popover** (`#0f0d09`): `--popover`. Slightly warmer than background, for floating UI.
- **Secondary** (`#1c1a16`): `--secondary`. Muted warm brown-black for secondary surfaces and muted backgrounds.
- **Bg Elevated** (`#18181b`): `--bg-elev`. Cooler elevated surface — used for shiny-cta background and other raised containers. 2 references.

### Accent Colors

- **Warm Cream** (`#e8e2d3`): `--accent`. A warm off-white with yellow undertones. Used as a decorative contrast against the dark background — appears in subtle gradient stops and highlight edges. 4 references.
- **Deep Dark** (`#18181a`): `--accent-deep`. Very dark, near-black surfaced used for tertiary UI elements and as background for the shiny CTA. 8 references.
- **Shadcn Accent** (`#211f1a`): `--accent-shad`. Dark warm brown for shadcn accent slots. 5 references.

### Interactive

- **Hover Signal**: Links transition from `var(--text)` (`#fafafa`) to `var(--signal)` (`#c9e265`) on hover, with a 2-4px diagonal translate for spatial feedback.
- **Focus Ring** (`#c1e64d`): `--ring`. Same as shadcn primary. 5 references. Applied at 50% opacity via `color-mix(in oklab, var(--ring) 50%, transparent)`.
- **Active Scale**: Buttons scale to 97% on active press (`scale(.97)`).
- **Shiny CTA Hover**: Gradient angle shifts from 0deg to 95deg, gradient percent expands from 5% to 20%, and the shine color changes to the subtle variant. Background stays `#18181a` but the animated gradient border creates the hover feedback.
- **Selection** (`#c9e265`): `::selection` uses the signal lime as highlight background with `--accent-deep` text.

### Neutral Scale

The text hierarchy uses four levels of warm white-to-gray, creating depth without color:

- **Text** (`#fafafa`): `--text`. Primary body and heading text — near-white with slight warmth. 40 references.
- **Text Soft** (`#c8c7c2`): `--text-soft`. Secondary text — warm light gray with beige undertones. Used for badges, secondary UI text. 35 references.
- **Text Muted** (`#9a9994`): `--text-muted`. Tertiary text — mid warm gray. Used for less prominent labels, card body text. 32 references.
- **Text Faint** (`#7a7a76`): `--text-faint`. Subtlest text — dark warm gray. 7 references. Used for the most de-emphasized labels.

### Surface & Borders

Borders use transparent white for their glass effect — they're alpha channels, not opaque colors:

- **Border** (`#ffffff29`): `--border`. White at ~16% opacity. Used for card edges, input borders, nav outline. Renders as a subtle hairline glow on dark surfaces. 52 references.
- **Border Strong** (`#ffffff29`): `--border-strong`. Same white-alpha value as border but semantically stronger. 3 references.
- **Border (shadcn)** (`#ffffff29`): `--border-shad`. shadcn slot. Same transparent white. 15 references.
- **Input** (`#ffffff14`): `--input`. White at ~8% opacity. Very subtle input field border. 9 references.

### Shadow Colors

Shadows carry color — warm darks and lime glows:

- **Card Shadows**: Offset dark with warm undertones — `#000c`, `#000000b3`, `#0000004d` — creating depth against the already-dark background.
- **Inset Highlights**: `#ffffff0a`, `#ffffff0f`, `#ffffff0d` — white at 4-6% opacity creates the frosted-glass edge illusion.
- **Brand Glow**: `#c9e26573`, `#c9e26599`, `#c9e265b3` — lime signal at 45-70% opacity used for dot/indicator glows.
- **Shiny CTA Shadow**: `inset 0 1px #ffffff8c, inset 0 -1px #00000014, 0 12px 32px -10px #e8e2d340` — cream-tinted ambient shadow + white inset highlight.

### Color Philosophy

Wibify's palette is a study in restraint. The entire chromatic budget is spent on a single color — `#c9e265`, a lime-chartreuse that sits at the warm-green/cool-yellow threshold. Everything else is warm grayscale: near-blacks with red-brown undertones, off-whites with beige warmth, and transparent whites for glass edges. The system communicates sophistication through absence: no blues, no purples, no secondary accent colors beyond the single lime. This single-accent strategy makes every appearance of the signal color meaningful — it's always a deliberate brand moment, never decorative noise. Shadows reinforce this: they carry warmth (cream-tinted ambient shadows, not cool grays) and occasionally the lime glow itself.

## 3. Typography Rules

### Font Family

- **Primary Sans**: Switzer (self-hosted, woff2). Weights: 400, 500, 600, 700, 800. Used for display, body, UI, captions. Declared as `--font-display` and `--font-body`. A neo-grotesk with geometric precision and humanist alternates via OpenType features.
- **Serif Accent**: Instrument Serif (self-hosted, woff2). Weight 400 only (normal + italic). Declared as `--font-serif`. A high-contrast Didone used exclusively for italic emphasis moments.
- **Monospace**: JetBrains Mono (self-hosted, woff2). Weights: 400, 500. Declared as `--font-mono`. A developer-friendly mono with ligatures, used for code snippets and technical labels.
- **Fallbacks**: System-ui sans-serif stack for Switzer, Georgia for Instrument Serif, ui-monospace for JetBrains Mono. Each font has a size-adjusted fallback declared via `@font-face` with `size-adjust`, `ascent-override`, and `descent-override`.
- **OpenType Features**: `font-feature-settings: "ss01", "ss02"` applied globally on `body`. ss01 enables alternate 'a' (single-storey), ss02 enables alternate 'l' and 't' with curved terminals — these are Switzer's brand-alternate glyphs that differentiate it from generic grotesks.

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Features | Notes |
|------|------|------|--------|-------------|----------------|----------|-------|
| Display Hero | Switzer | clamp(2.5rem, 9vw, 7rem) | 800 | 1.1 | -0.05em | ss01, ss02 | Hero headline — fluid viewport scaling |
| Display Large | Switzer | clamp(2.25rem, 5vw, 4rem) | 700 | 1.1 | -0.03em | ss01, ss02 | Section-start display text |
| Section Heading | Switzer | clamp(2.15rem, 11vw, 3.25rem) | 700 | 1.2 | -0.03em | ss01, ss02 | `h2`-level section titles |
| Subheading Large | Switzer | 1.5rem | 600 | 1.3 | -0.025em | ss01, ss02 | `h3`-level subheads |
| Subheading | Switzer | 1.25rem | 600 | 1.4 | -0.025em | ss01, ss02 | `h4`-level, card titles |
| Body Large | Switzer | 1.125rem | 400 | 1.625 | 0em | ss01, ss02 | Lead paragraphs, testimonials |
| Body | Switzer | 1rem | 400 | 1.5 | 0em | ss01, ss02 | Default prose |
| Body Small | Switzer | 0.875rem | 400 | 1.4 | 0em | ss01, ss02 | Secondary prose, list items |
| Button | Switzer | 0.875rem | 500 | 1.5 | -0.02em | ss01, ss02 | Primary button label |
| Button Small | Switzer | 0.7rem | 500 | 1.5 | 0em | ss01, ss02 | Compact button, nav controls |
| Link | Switzer | 0.875rem | 600 | 1.5 | 0em | ss01, ss02 | Inline and standalone links |
| Caption | Switzer | 0.75rem | 400 | 1.3 | 0.012em | ss01, ss02 | Image captions, metadata |
| Caption Small | Switzer | 0.66rem | 400 | 1.3 | 0.035em | ss01, ss02 | Card labels, eyebrow text |
| Code Body | JetBrains Mono | 0.875rem | 400 | 1.5 | 0em | ss01, ss02 | Inline code, code blocks |
| Serif Accent | Instrument Serif | inherit | 400 | inherit | -0.025em | none | Italic emphasis spans within headings |

### Principles

- Weight 800 is Wibify's headline voice — not 700, not 900. The extra-bold weight on Switzer creates the compressed, urgent energy that defines the hero section.
- Tracking at display sizes is always negative (`-0.05em` to `-0.03em`). Switzer's geometric letterforms benefit from tightening at large sizes — loose tracking reads as generic sans-serif.
- Instrument Serif italic is never used as a heading font — it appears exclusively as inline `<em>` or `<i>` within Switzer headings. This creates a "two-voice" effect: rational structure (Switzer) punctuated by editorial flourish (Instrument Serif).
- OpenType features `"ss01"` and `"ss02"` are non-negotiable. Without them, Switzer defaults to its standard grotesk glyphs and loses the brand's typographic DNA. Always enable them on any text element.
- Line height compresses as size increases: 1.1 at display, 1.5 at body, 1.3 at caption. The tighter display line-height creates the striking, poster-like hero impression.
- JetBrains Mono is weight 400 only for code — never use weight 500 in code contexts. The lighter weight preserves readability at small sizes against the dark background.

## 4. Components

### Buttons

The system uses three button styles: the shiny CTA (primary), a secondary outlined variant, and ghost text-only buttons. All three are available; button radius varies by context — primary CTAs are pill-shaped, ghost buttons are flat.

**Primary (Shiny CTA)** (`button-primary`)
- Background: `#18181a`
- Text: `#fafafa`
- Padding: 0.85rem 1.4rem
- Radius: 9999px (pill)
- Font: 0.875rem Switzer weight 500, `"ss01"`
- Border: transparent (visual edge via inset shadow)
- Hover: gradient animation shifts angle from 0deg to 95deg, shine expands; background unchanged
- Use: Primary CTA ("Start a project", "Send request")

**Secondary** (`button-secondary`)
- Background: transparent
- Text: `#fafafa`
- Border: `#3a3a3a` (dark hairline)
- Radius: 9999px
- Padding: 1rem 1.85rem
- Font: 0.875rem Switzer weight 500, `"ss01"`
- Use: Secondary actions alongside primary CTAs

**Ghost** (`button-ghost`)
- Background: transparent
- Text: `#9a9994`
- Border: transparent
- Radius: 0px
- Padding: 0.05rem 0.15rem
- Font: 0.7rem Switzer weight 400, `"ss01"`
- Use: De-emphasized actions, inline controls

### Cards & Containers

**Card** (`card`)
- Background: `#13110e`
- Border: transparent white at ~4% (glass edge)
- Radius: 24px
- Shadow: `inset 0 1px #ffffff0a, 0 24px 48px -32px #000c`
- Padding: 2rem 1.75rem (varies by context — portfolio cards are larger)
- Font: body text at `var(--text-muted)`, headings at 0.66rem weight 800
- Hover: background deepens to `#141416d1`, shadow intensifies with lime-tinted border glow `0 0 0 1px #c9e26524`

### Inputs & Forms

**Text Input** (`input-text`)
- Background: transparent
- Text: `#fafafa` (inherited)
- Border: transparent white at ~8%
- Radius: 0px (flat)
- Padding: 0.75rem 0.9rem
- Font: 0.7rem Switzer weight 400, `"ss01"`
- Focus: border transitions to `#c1e64d` (ring color)
- The system uses flat inputs intentionally — cards and buttons carry the radius, inputs stay crisp

**Error Text** (`error_text`)
- Background: transparent
- Text: `#ffb4b4`
- Radius: 8px
- Padding: 0.65rem 0.85rem
- Font: 0.78rem

### Badges / Tags / Pills

**Default Badge** (`badge-default`)
- Background: `#1c1a16`
- Text: `#c8c7c2`
- Border: transparent
- Radius: 9999px (pill)
- Padding: 0.32rem 0.6rem
- Font: 0.74rem Switzer weight 600, `"ss01"`
- Shadow: `0 8px 24px -8px #0009`
- Status dot variant: radius 50%, shadow `0 0 8px #c9e265b3` (lime glow)

### Navigation

**Nav Header** (`nav-header`)
- Background: `#0a0a0b` at 60% opacity (glass)
- Text: `#fafafa`
- Border bottom: transparent white at ~18%
- Backdrop filter: `blur(24px) saturate(140%)`
- Radius: 9999px (pill container)
- Padding: 0.85rem 0.85rem 0.85rem 2.25rem
- Shadow: `inset 0 1px #ffffff14, inset 0 -1px #0006, 0 32px 48px -24px #0009`
- Brand mark: 8px dot with `#c9e265` fill and pulsing glow

**Nav Brand** (`nav-brand`)
- Font: 0.95rem Switzer weight 700, `"ss01"`
- Letter spacing: -0.02em
- Color: `#fafafa`

**Nav CTA** (`nav-cta`)
- Background: transparent
- Text: `#c9e265` (signal)
- Radius: 50% (circular icon button)
- Padding: 0.45rem 0.45rem 0.45rem 1.1rem
- Font: 0.82rem

### Decorative Elements

- **Brand Mark Pulse**: The 8px lime dot in the nav has a `::before` pseudo-element with `opacity: 0.35` and an expanding pulse animation (`pulse 2.4s var(--easing) infinite`) — a 3px inset ring that breathes.
- **Shiny CTA Border Effect**: The primary CTA uses a complex `::before` + `::after` gradient border animation. A conic gradient rotates around the button perimeter, creating an animated shimmer effect that intensifies on hover. The gradient uses `--signal` as highlight and `--shiny-cta-highlight-subtle` (`#dcec93`) as the subtle variant.
- **Section Numbering**: Sections use bracketed numbers like `[01]`, `[02]` in `var(--text-faint)` — a magazine-inspired navigational motif.
- **Gradient Overlays**: Multiple sections use gradient fades (`from-background to-transparent`) to create depth transitions between content blocks.

## 5. Layout Principles

### Spacing System

Base unit: 4px (`--spacing: .25rem`). The system uses Tailwind's spacing scale:

- **xs**: 4px — icon padding, tight inline gaps
- **sm**: 8px — component internal gap, list item spacing
- **md**: 12px — section padding, card internal margins
- **lg**: 16px — container padding, component gap
- **xl**: 24px — section spacing, card grid gap
- **2xl**: 32px — large section separators
- **3xl**: 48px — hero-to-section spacing

### Grid & Container

- **Max Width**: 1440px (`--max`). Content is centered with generous side padding that collapses on mobile.
- **Hero Pattern**: Full-viewport hero with background image, large fluid headline, and CTA row. Section numbering in brackets precedes each major section.
- **Portfolio Grid**: 2-column grid on desktop, single column on mobile. Cards span full grid width with overlapping image/text layers.
- **Content Sections**: Alternating full-width dark backgrounds with contained content. No sidebars — single-column content flow.

### Whitespace Philosophy

Wibify treats whitespace as a luxury material. Section spacing is "very-roomy" by the style archetype classification — 10vh+ gaps between sections, 9rem+ padding on hero areas, and generous internal card padding (2rem+). The dark background makes whitespace invisible, which paradoxically makes it feel more expansive: content floats on darkness rather than being boxed in by visible containers. This is the Apple Glass influence: surfaces feel suspended, not contained.

### Border Radius Scale

- **none**: 0px — inputs, flat buttons, divider lines
- **sm**: 4px — small UI elements, checkbox corners
- **md**: 8px — compact cards, dropdown panels
- **lg**: 12px — `--radius`, default component radius
- **xl**: 16px — `--radius-2xl`, larger cards
- **2xl**: 24px — `--radius-3xl`, portfolio cards, main card surface
- **3xl**: 32px — `--radius-4xl`, hero cards
- **full**: 9999px — navigation pill, primary CTAs, badges, brand mark dot

The radius contrast is intentional: navigation and CTAs are fully pill-shaped (approachable, friendly), cards are generously rounded (premium, tactile), and inputs are flat (functional, precise).

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat | No shadow, transparent bg | Inputs, ghost buttons, body text |
| Ambient | `inset 0 1px #ffffff0a, 0 24px 48px -32px #000c` | Default card state |
| Standard | `inset 0 1px #ffffff0f, inset 0 -1px #0006, 0 32px 48px -24px #0009` | Navigation pill |
| Elevated | `inset 0 1px #ffffff0f, 0 40px 80px -24px #000000b3` | Hovered card, modal content |
| Deep | `0 44px 90px -32px #000000f2, 0 0 0 1px #c9e26524` | Active/hovered card (lime-tinted) |
| Ring | 0 0 0 3px `color-mix(in oklab, var(--ring) 50%, transparent)` | Focus-visible ring |

### Shadow Philosophy

Wibify's shadow system uses warm-toned darks (not neutral grays) with inset white highlights that simulate light hitting frosted glass. Every shadow pair has two components: an inset white glow at the top edge (`inset 0 1px #ffffff0a`) and a deep dark offset shadow. The inset highlight is the brand's shadow signature — it's what makes surfaces read as glass rather than paper. Lime-tinted borders (`#c9e26524`) appear at the highest elevation level, pulling the brand color into the depth system. The system is intentionally limited to ~5 elevation levels — enough to create clear surface hierarchy without the complexity of a full Material-style elevation ramp.

## 7. Do's and Don'ts

**Do's:**
- Do use Switzer weight 800 for display headlines — weight 800 is Wibify's headline voice, not 700 or 900
- Do enable `font-feature-settings: "ss01", "ss02"` on every text element — these OpenType alternates are Wibify's typographic DNA
- Do use `#c9e265` as the single chromatic accent — the lime-chartreuse signal color anchors every brand moment
- Do use backdrop-blur with saturate(140%) on elevated surfaces — glass treatment is a material choice, not decoration
- Do pair inset white highlights (`inset 0 1px #ffffff0a`) with offset dark shadows — the glass-edge effect requires both
- Do use Instrument Serif italic exclusively within Switzer headings — the two-font voice is intentional, not a fallback
- Do set the page background to `#080706` — this warm near-black is the foundation of every surface
- Do use pill-shaped radius (9999px) for navigation and primary CTAs — the rounded/pill contrast with flat inputs is a deliberate system choice
- Do track negative at display sizes (`-0.05em` to `-0.03em`) — Switzer's geometry needs tightening at scale

**Don'ts:**
- Don't use pure black `#000000` for backgrounds — Wibify uses warm near-black `#080706` with red undertones
- Don't use weight 400 for headlines — 400-weight Switzer at display sizes reads as body text, not brand voice
- Don't add a second accent color — the single lime `#c9e265` accent is the entire chromatic strategy; adding blue, purple, or orange dilutes the brand
- Don't use opaque borders — Wibify's glass aesthetic depends on transparent-white borders (`#ffffff` at 8-18% alpha)
- Don't set border-radius on inputs — inputs are intentionally flat (0px) to contrast with pill-shaped CTAs and rounded cards
- Don't use Instrument Serif as a heading font — it exists only for italic emphasis within Switzer headings
- Don't disable OpenType features on body text — `"ss01"` and `"ss02"` are not optional; Switzer without them is a different typeface
- Don't use light gray backgrounds (`#f5f5f5`, `#fafafa`) — the design system is exclusively dark-mode; light surfaces break the glass depth illusion
- Don't use positive letter-spacing at display sizes — Wibify tracks tight at scale; positive tracking reads as generic at large sizes

## 8. Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|------|-------|-------------|
| Default | < 640px | Single column, hamburger menu, stacked cards, reduced headline scale (clamp floors) |
| sm | 640px | Two-column grid available, nav items inline |
| md | 768px | Portfolio grid expands, section padding increases |
| lg | 1024px | Full nav with CTA visible, multi-column layouts, max content width active |
| xl | 1280px | Maximum container width (1440px), generous side margins |

### Touch Targets

- Navigation controls: minimum 40px (`--nav-control-size: 2.5rem`)
- Buttons: minimum 0.85rem vertical padding (~13.6px at base, larger on primary)
- Links in lists: 1rem+ vertical padding for tappable rows

### Collapsing Strategy

- Typography uses `clamp()` for all major headings — headlines scale continuously between mobile and desktop without breakpoint jumps
- Navigation collapses to a hamburger menu below `lg`, with the CTA moving into the mobile menu
- Portfolio cards stack from 2-column to single column
- Section padding compresses from 9rem+ to ~4rem on mobile
- The glass nav pill maintains its shape but reduces internal padding

### Image Behavior

- Hero background image fills viewport with object-fit cover
- Portfolio card images use Next.js Image with responsive srcSet
- Process/illustration images scale to container width with aspect-ratio preservation

## 9. Agent Prompt Guide

### Quick Color Reference

- Primary CTA bg: `#18181a`
- Primary CTA text: `#fafafa`
- Brand accent (signal): Wibify Lime (`#c9e265`)
- Page background: Warm near-black (`#080706`)
- Card surface: `#13110e`
- Heading text: `#fafafa`
- Body text: `#c8c7c2`
- Muted text: `#9a9994`
- Faint text: `#7a7a76`
- Border: transparent white (~18% on dark)
- Focus ring: `#c1e64d` at 50% opacity
- Error: `#f9423d`
- Success: `#00c0a5`

### Example Component Prompts

> "Create a hero section on warm near-black background (#080706). Headline at clamp(2.5rem, 9vw, 7rem) Switzer weight 800, line-height 1.1, letter-spacing -0.05em, color #fafafa, font-feature-settings 'ss01' 'ss02'. Subtitle at 1.125rem Switzer weight 400, line-height 1.625, color #c8c7c2. Primary CTA as a pill-shaped button (9999px radius) with background #18181a, text #fafafa, padding 0.85rem 1.4rem, font 0.875rem Switzer weight 500. Add a glass navigation pill at the top: background rgba(10,10,11,0.6), backdrop-filter blur(24px) saturate(140%), radius 9999px, shadow inset 0 1px rgba(255,255,255,0.08), inset 0 -1px rgba(0,0,0,0.4), 0 32px 48px -24px rgba(0,0,0,0.6)."

> "Create a portfolio card with background #13110e, border-radius 24px, shadow inset 0 1px rgba(255,255,255,0.04) and 0 24px 48px -32px rgba(0,0,0,0.8). Card title at 0.66rem Switzer weight 800, letter-spacing 0.035em, color #9a9994 (uppercase eyebrow). Card body text at 0.875rem Switzer weight 400, color #9a9994. On hover: background deepens to rgba(20,20,22,0.82), shadow adds 0 0 0 1px rgba(201,226,101,0.14) (lime-tinted border glow), and content shifts translate(-4px)."

> "Create a lime signal badge with pill shape (9999px radius), text #c8c7c2, background #1c1a16, padding 0.32rem 0.6rem, font 0.74rem Switzer weight 600 with 'ss01' 'ss02'. Add a status dot variant: 50% radius circle with background #c9e265 and box-shadow 0 0 8px rgba(201,226,101,0.7)."

> "Create a form with flat inputs: background transparent, border 1px solid rgba(255,255,255,0.08), border-radius 0px, padding 0.75rem 0.9rem, text color #fafafa, font 0.7rem Switzer weight 400. On focus: border color transitions to #c1e64d. Labels at 0.875rem Switzer weight 500, color #c8c7c2, letter-spacing -0.02em. Error state: text color #ffb4b4 with bg transparent, border-radius 0.5rem, padding 0.65rem 0.85rem."

> "Create a dark immersive section with background #080706, a centered heading at clamp(2.15rem, 11vw, 3.25rem) Switzer weight 700, line-height 1.2, letter-spacing -0.03em, color #fafafa. Use Instrument Serif italic at weight 400 for emphasized words within the heading. Add a gradient overlay at the bottom: linear-gradient(to bottom, transparent, #080706) to create a fade-out transition."

> "Create a navigation pill matching Wibify's style: a single rounded container (9999px radius) with background rgba(10,10,11,0.6), backdrop-filter blur(24px) saturate(140%), border 1px solid rgba(255,255,255,0.16). Inside: brand name at 0.95rem Switzer weight 700, letter-spacing -0.02em, color #fafafa, preceded by an 8px circular brand mark in #c9e265 with a pulsing glow ring (box-shadow: 0 0 10px rgba(201,226,101,0.5), with a ::before pseudo expanding and fading). Right side: a circular icon CTA button (50% radius) with color #c9e265."

### Iteration Guide

1. Always enable `font-feature-settings: "ss01", "ss02"` on any Switzer text element. These OpenType alternates transform Switzer from a generic grotesk into Wibify's branded typeface — skip them and the typography loses its identity.
2. Start every surface from `#080706` (warm near-black). Never use `#000000` — the red undertones in `#080706` are the foundation of the warm-dark palette.
3. Apply the glass treatment formula to any elevated surface: translucent dark background + `backdrop-filter: blur(24px) saturate(140%)` + inset white highlight shadow (`inset 0 1px rgba(255,255,255,0.04-0.08)`) + offset dark shadow.
4. Use `#c9e265` exactly once per section — as a link hover, a badge glow, or the brand mark dot. The lime signal is a spice, not a sauce. Overusing it defeats the single-accent strategy.
5. For typographic hierarchy, modulate weight before size. Weight 800 = headline, weight 600 = subhead/nav/link, weight 500 = button, weight 400 = body. Only change size when weight alone isn't enough.
6. Set border-radius to 0px on inputs and text fields — the flat/crisp input + pill CTA + rounded card contrast is a deliberate system choice. Do not round inputs.
7. For shadows, always pair an inset white top edge (`inset 0 1px rgba(255,255,255,0.04-0.10)`) with the offset dark shadow. The inset highlight is what makes surfaces read as glass — without it, shadows look like paper elevation.
8. Use Instrument Serif italic only inside Switzer heading tags as `<em>` or `<i>`. Do not set Instrument Serif as the primary font for any heading or body block — it's a spice font, not a workhorse.
