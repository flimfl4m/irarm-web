# irarm-web

The irARM website: React 19 and TypeScript on Vite, GSAP and three.js, PHP 8.1 endpoints and MySQL. `npm run build` leaves the whole deployable site in `dist/`.

`docs/ADMIN-GUIDE.md` is for the people who run the site, and `deploy/CUTOVER.md` is for going live.

## Set up

Node 22 and Docker.

```sh
npm ci
cp public/private/config.example.php public/private/config.php   # then put the local values in
npm run preview                                                  # builds, starts the database and PHP
```

Local values: database `irarm_local` on `127.0.0.1`, with the user and password in `docker-compose.yml`, and `mail.to` a test address. The port is 3307; if it is taken, copy `.env.example` to `.env`, change `DB_PORT`, and use the same port in `config.php`.

The first admin is made at `/admin/` with the code in `dist/private/state/setup-token.txt`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite on 4552, with PHP on 4551 |
| `npm run build` | The complete site in `dist/` |
| `npm run preview` | Builds, then serves `dist/` with PHP 8.1 and the database on http://127.0.0.1:4550. `-- --no-build` skips the build, `-- --stop` stops it |
| `npm run preview:php` | The same with the computer's own PHP, on port 8080 or `PORT` |
| `npm run db:up`, `npm run db:reset` | Start the database; put it back to the seed and empty the local uploads |
| `npm run seed` | Writes `database/seed.sql` from `content/` |
| `npm run assets`, `npm run og`, `npm run render:schematics` | Pictures, share cards and schematic stills. Their output is committed |
| `npm run check:fit` | Do the batteries fit? Every model and variant, through the whole sequence (port 4553) |
| `npm run check` | Everything: types, lint, unit, battery fit, PHP, facts, links, API, Apache, browsers, layouts |
| `npm run check:release` | `check`, then Lighthouse. Fails while an owner item is open |

If the computer's PHP has no MySQL driver, let the container stand in for it:

```sh
npm run preview -- --stop
PATH="$PWD/scripts/harness/bin:$PATH" PORT=4550 npm run preview:php
```

No mail is ever sent locally: it lands in `qa/mail/capture.eml`. `check:api` and `test:e2e` empty the local enquiries and admin accounts.

## How pages are made

1. The build prerenders the fixed pages, and makes templates with marked slots for products, lines, the catalogue and posts.
2. PHP's `Publisher` fills those slots from the database and writes real HTML files, the sitemaps and the search index. It runs when content changes in the admin and when a new build arrives: Deploy's health check sets it off, and so does the first API call.
3. React hydrates what is there. A page with no file yet is drawn from the API.

`private/lib/Render.php` is the only place that turns database content into HTML. The guard in `index.html` handles old addresses, missing slashes and unknown pages.

## Adding a schematic model

1. Add its parts and labels to `src/content/schematics.json` and its movements to `src/three/schematic/pose.ts`.
2. Build it from the kit in `src/three/schematic/models/`.
3. Give the batteries a bay in the housing and mark the main body `k.hull` (`scripts/check-fit.mjs` says why); `power` rides on the housing (`with: 'housing'`) and slides out along the bay.
4. Run `npm run check:fit` (it must say `fit: 0 problems`; `--sheet` writes frames to `qa/sheets/` to look at), then `npm run render:schematics`, look at the stills, run `npm test`, and commit the output.

## Changing the database

- Every change is a new file, `database/migrations/NNN_name.sql`, and the same change in `database/schema.sql`. Never edit a migration that has shipped.
- Keep to MySQL 5.7 and MariaDB 10.4.
- **The seed runs once, on an empty database.** After the first deploy, a content fix goes through the admin or a guarded data migration (`UPDATE … WHERE slug = …`, or `INSERT … SELECT … WHERE NOT EXISTS`). Changing `content/` alone changes nothing on the server.
