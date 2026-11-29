# Image brief

## The project
- **Framework:** Next.js 16 (App Router), React 19. Images are static files in `public/` and are referenced from the root (`public/gallery/img1.jpg` → `/gallery/img1.jpg`).
- **Code:** https://github.com/3a8el/portfolio (public). Local folder: `d:\My portfolio`.
- **Your job:** produce the image files. Code changes are made separately, so please don't edit or push code.

## Art direction
- Concept: "I design with code". Precise and crafted; images resolve from pixels and characters into sharp design.
- Colours of the site: ink `#0f0f0f`, cream `#f0f0e6`, orange `#ff6426`.
- No warm washes, glows or soft gradient fades.
- The images replace placeholders. They must be original or properly licensed, with no logos or artwork belonging to others, and nothing invented that would read as real client work.

## What is needed

### 1. Gallery — 12 images
| | |
|---|---|
| Files | `public/gallery/img1.jpg` … `img12.jpg` (keep these names; all 12 are needed) |
| Size | 2100 × 1400, **exactly 3:2** (other ratios get stretched on the board) |
| Format | JPG, sRGB, under 400 KB each |
| Code | `src/components/PixelGallery.jsx` (titles and years are in `PLATES`) |

The images sit on a dark board, dimmed and pixelated into large blocks until hovered. Each needs a strong, simple composition and its own palette, and should look different from the other 11. Please also give a short title and year for each.

### 2. Selected work — 4 images, one per project
| | |
|---|---|
| Files | `public/work/<project-name>.jpg` (new folder) |
| Size | 1600 × 2000 (4:5) |
| Format | JPG, sRGB, under 400 KB each |
| Code | `src/components/SelectedWork.jsx` (`PROJECTS` array) |

Phones crop these to 4:3 from the centre, so keep everything important inside the middle 60% of the height. These represent real projects: ask me for screenshots or material before designing them.

### 3. Footer hands — 2 images
| | |
|---|---|
| Files | `public/hand-left.jpg`, `public/hand-right.jpg` |
| Size | 1500 × 1500 (square) |
| Format | JPG, black and white |
| Code | `src/components/Footer.jsx` |

- Pure white background, no shadows.
- `hand-left`: arm enters from the **left** edge, fingers reach right. `hand-right`: arm enters from the **right** edge, fingers reach left. The two reach towards each other.
- They are redrawn as text characters, 80 characters wide. Anything lighter than mid-grey disappears, so the hands need mid-to-dark tones, a clear silhouette and visible gaps between the fingers.

## Not needed
`public/portrait.png` is final. Any other image in `public/` is unused or belongs to old pages.
