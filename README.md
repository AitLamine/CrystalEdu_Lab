# CrystalEdu Lab

**An interactive 3D crystallography lab in the browser: explore Bravais lattices, Miller indices, and symmetry operations without installing any software.**

**Open it: [crystaledu.vercel.app](https://crystaledu.vercel.app)** · [data sheets of the structures](https://crystaledu.vercel.app/structures/) · [fiches en français](https://crystaledu.vercel.app/fr/structures/)

![CrystalEdu Lab: the (111) plane in a face-centred cubic cell](public/preview.png)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Usage](#usage)
- [Links to a View](#links-to-a-view)
- [Project Structure](#project-structure)
- [How to Cite](#how-to-cite)
- [Contributing](#contributing)
- [Author](#author)
- [License](#license)

## Overview

Crystallography is hard to teach from static textbook diagrams: lattices, symmetry elements, and Miller planes are inherently 3D, and a flat figure only shows one angle at a time. **CrystalEdu Lab** turns those diagrams into something students can rotate, reset, and step through interactively, directly in a browser, on desktop or phone.

It's built for undergraduate materials-science / crystallography courses: instructors can use it to demonstrate concepts live, and students can use it on their own to build intuition before an exam. No software installation, no license, just a link.

## Features

- **20 structures**: the 14 Bravais lattices, HCP and 5 ionic or covalent crystals (CsCl, NaCl, ZnS, CaF₂, diamond), each with adjustable supercell repetition, ball-and-stick / space-filling (CPK) render modes, and an explanation. HCP is also shown as a hexagonal prism.
- **Miller indices explorer**: **directions [uvw]** and **planes (hkl)** in any of the 14 Bravais lattices, cut to the cell as in textbooks, one plane or the whole family, with configurable origin. The intercepts, the spacing d, the family and the reasons are written below the indices.
- **Symmetry operations lab**: apply proper rotations (1, 2, 3, 4, 6) and rotoinversions (1̄, 2̄, 3̄, 4̄, 6̄) to a point and watch its orbit form in 3D, alongside a live 2D stereographic projection.
  - **Direct mode**: apply an operation and see the full orbit at once.
  - **Step-by-step mode**: walk through each symmetry-equivalent position one at a time, useful for teaching how an orbit is built.
- **Structure Gallery**: browse all 20 structures side by side as a quick reference.
- **Links to a view**: the address follows what is shown, so a teacher can send one exact view to a class.
- **Data sheets**: one text page per structure (coordinates, Z, coordination, packing, examples), in English and French.
- **Bilingual UI**: full English / French interface toggle.
- **Responsive design**: usable on phone, tablet, and desktop; layout adapts rather than hiding content.
- **In-app feedback form**: users can report issues or suggestions directly from the footer.

## Tech Stack

- **[Next.js 16](https://nextjs.org/)** (App Router, static export)
- **[React 19](https://react.dev/)**
- **[Three.js](https://threejs.org/)** for the 3D scene (lattices, symmetry orbits)
- **HTML5 Canvas** for the 2D stereographic projection
- Deployed on **[Vercel](https://vercel.com/)**

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 20.19+ and npm

### Installation

```bash
git clone https://github.com/AitLamine/CrystalEdu_Lab.git
cd CrystalEdu_Lab
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Tests

```bash
npm test
```

Checks the science: atoms per cell, Z, coordination, packing, Miller planes and spacings, the 12 symmetry operations, and the links. It also runs before every build, so a wrong value stops the publication.

### Production build

```bash
npm run build
```

This produces a static export in the `out/` directory (see `next.config.js`), which can be deployed to any static host (Vercel, GitHub Pages, Netlify, etc.). To preview it locally before deploying:

```bash
npm start
```

## Usage

1. **Crystal Structures tab**: pick a structure from the dropdown (or the Gallery), adjust supercell repetitions, toggle bonds/render mode, and drag to rotate / scroll to zoom.
2. **Miller Indices tab**: switch between Directions and Planes, choose a lattice, enter the `[uvw]` or `(hkl)` indices (−6 to 6), and read the explanation below them. "Whole family" shows all the parallel planes.
3. **Symmetry tab**: choose an operation to see the whole result in the 3D view and in the 2D stereographic projection, or use Step-by-Step to build it yourself with rotations and inversions.
4. **Gallery tab**: browse all 20 structures at a glance and jump straight to any of them.
5. **Controls**: on mobile, tap the Controls icon in the bottom nav to open the settings drawer; on desktop, the same controls live in the side panel.
6. Use the language toggle (FR/EN) and theme toggle (☀️/🌙) in the header at any time; the footer's **Feedback** button opens a short form for bug reports or suggestions.

## Links to a View

Use the **Copy link** button, or write the address by hand:

| Address | View |
|---|---|
| `/?s=nacl` | a structure (add `&cells=2x2x2`, `&render=fill`) |
| `/?s=hcp&prism=1` | HCP as a hexagonal prism |
| `/?hkl=111&lattice=fcc` | a plane (add `&family=1` for all parallel planes) |
| `/?uvw=-110` | a direction |
| `/?op=-4` | a symmetry operation (`1 2z 2y 3 4 6 -1 -2z -2y -3 -4 -6`) |
| `&lang=fr` | in French |

## Project Structure

```
crystaledu/
├── app/                  # Next.js App Router: application, data sheets, sitemap, error pages
├── components/           # AppShell (3D scenes and state), one control panel per tab, dialogs
├── lib/                  # structs (structures), miller, symmetryOperations, viewLink, translations
└── tests/                # science tests (npm test)
```

## How to Cite

L. Ait Lamine, *CrystalEdu Lab*, version 2.1.0, 2026, https://crystaledu.vercel.app (see `CITATION.cff`; the Help window of the app shows the current version).

## Contributing

Issues and pull requests are welcome. If you're proposing a larger change, please open an issue first to discuss what you'd like to change.

## Author

**Lahcen Ait Lamine**
[GitHub @AitLamine](https://github.com/AitLamine)

## License

All rights reserved. No open-source license has been applied to this project yet.
