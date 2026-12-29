# Accessibility Statement

TheStudentRepo aims to be usable by every student, including those using
assistive technology. The site (https://atsdopi.github.io/TheStudentRepo/)
is a lightweight static site — no framework bloat, no captchas, no accounts,
no paywalls.

## What we do

- **Semantic HTML** — landmarks, headings in logical order, lists for lists
- **Keyboard navigation** — the explorer sidebar, filters and search are
  fully operable without a mouse; visible focus states
- **Color contrast** — text meets WCAG AA against the dark background
  (verified during the design pass; the amber accent is never used for
  body-sized text on black)
- **No color-only meaning** — offer types (student/free/starred) are labeled
  with text and shape, never hue alone
- **Reduced motion** — the animated stat counters respect
  `prefers-reduced-motion`
- **Icons are decorative SVG** — meaning is always carried by adjacent text,
  icons have no accessibility-critical role
- **Responsive** — usable at 320 px wide, zoom to 200% without horizontal
  scroll on the main content

## Known limitations

- The markdown tables on GitHub itself (the `docs/` files) are rendered by
  GitHub and inherit GitHub's own accessibility — wide tables can be awkward
  with screen readers; the website explorer is the accessible way to browse
- Flag/language content is text-only by design; country names are always
  written out

## Reporting a barrier

Hit something that doesn't work with your setup? Open an issue:

https://github.com/ATSDopi/TheStudentRepo/issues/new?title=[A11Y]%20describe%20the%20barrier

Tell us your browser, assistive technology and what you were trying to do.
Accessibility issues are treated as bugs, not feature requests.
