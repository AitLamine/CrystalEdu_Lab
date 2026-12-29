# Changelog

## 2.1.0 (2026-12-29)

**Science**
- NaCl: the Na⁺ at the centre of the cell was missing.
- Trigonal R: angle 75° in place of 60° (60° is the primitive cell of FCC, a cubic lattice).
- Wrong example materials replaced (tP, oP, oI, oF, oC, mP, CsCl type).
- Symmetry: standard signs for 1, 2, 1̄, 3̄, 4̄ and 6̄; 2 // Oy is an axis in the plane, not a mirror; 6̄ shows its mirror plane.
- Symmetry: the first point is now above the plane, so that × and ○ always have a meaning.
- 4̄ is rotation then inversion in the step rule, as the text says.
- Z counts formula units for compounds and lattice points for simple lattices.
- CsCl radius ratio 0.92; hexagonal P drawn with c/a = 1.633.
- The a, b, c arrows start from a lattice point, also with 2×2×2 cells.

**Miller indices**
- Planes are cut to the cell, as in textbooks; one plane or the whole family.
- All 14 Bravais lattices; c points up, as in the other tabs.
- Explanation shown: intercepts, spacing d, family, normal, special cases.

**New**
- Links to a view, "Copy link" button.
- Data sheet of each structure in English and French, sitemap, preview picture.
- Help window with conventions, sources and citation.
- HCP and hexagonal P as a hexagonal prism (ABAB layers in two colours).
- Notes of the structures, one hint per tab.

**Corrected**
- Light theme: the selected tab and buttons can be read.
- Phone: the Animation Speed buttons work; the cell is no longer cut; hints for touch.
- Ctrl+C and Ctrl+R no longer change the view; shortcuts act only in their tab.
- Reset in Step-by-Step stays in Step-by-Step; changing tab keeps the settings.
- Indices limited to −6 … 6; one star button at a time in the feedback form.
- Gallery: no cell is cut, c points up.
- Contrast of the text, size of the smallest text, keyboard use, French page language.
- No automatic rotation for visitors who ask their system for less motion.

**Code**
- Next.js 16.5.3 and React 19 (`npm audit`: 0).
- Science tests, run before every build.
- Fonts served by the app; the 3D view is drawn only when something changes.

## 2.0

Version of 2026-09-17 (tag `live-2026-09-17`).
