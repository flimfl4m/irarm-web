# Catalogue notes

The 23 product files were written once by `scripts/import-catalog.mjs` from the live pages (`recovered/products/`), the T-Clip flyer (A2820) and Appendix B of the build plan. They feed `database/seed.sql`; after the first deploy the admin is where products are edited.

| Product | Judgment |
| --- | --- |
| All | Names without the brand, "12 µm", "Features", "Eyepiece", "2x CR123A"; a stray dash and missing brackets mended. Page titles add "irARM" |
| Hawk 320-25 | The description was the 320-35's. Its lens, magnification, weight and warranty now follow the specification tabs (25 mm, 2.1x, 742 g, 2 years) |
| Hawk 640-25, 640-50 | The digital-zoom sentence of the description contradicted the tabs (1× – 8× continuous) and is left out |
| Hawk 640-35, 640-50 | "The package includes a rangefinder, external battery…" became "supports USB accessories such as a rangefinder or an external battery" |
| Hawk 640-35 | No NETD value on the live page, so no row |
| Hawk 640-35, 320-35 | Size "196 × 71 × 87 mm (6.9 × 2.8 × 3.4 in)" kept as written, though 196 mm is 7.7 in |
| PVST 320-19 | Field of view "11.6° (H) × 18.7° (V)" kept as text. No vertical angle is stored, so the key figures, the comparison table and the diagram leave it out |
| Mini line | "18650" everywhere (six pages said 16850) |
| T-Clip 640-35, 320-35 | Specifications built from the flyer and the description; the leftover Mini tabs dropped |
| iGhost Protocol | Kept as a minimal entry, text as written |
