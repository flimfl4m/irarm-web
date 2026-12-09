# Going live

## Staging

1. On the Staging page, set the staging database. Deploy fills it from `database/` when it is empty.
2. Press Deploy. It uploads `dist/`, checks `health.php` and tries the contact form as a dry run.
3. Make the first admin **straight away**: open `/admin/` and enter the code from `private/state/setup-token.txt` on the server (by FTP). The file goes when the account exists.
4. On the dashboard, check that static publishing is up to date, picture processing is available, the uploads folder is writable, and the CV folder is closed to the public.

## Before live

- [ ] The owner's open questions are answered (`src/content/owner-confirm.ts`).
- [ ] `mail.to` in `public/private/config.php` is the real address (OC-17). Deploy sends `mail` up as it is.
- [ ] The host accepts mail from `website@irarm.com`. Send a test from every form and look in the spam folder too.
- [ ] `https://…/uploads/cv/.canary` answers 403.
- [ ] The host compresses HTML, CSS, JavaScript, JSON and SVG.
- [ ] The host runs PHP 8.1 or later with `pdo_mysql`, `gd` (with WebP), `mbstring` and `fileinfo`.
- [ ] The WordPress files **and** database are backed up, and the backup has been opened.

## After live

- [ ] Make the live admin account, as on staging.
- [ ] Open these old addresses; each should land on the page beside it:

| Old | New |
| --- | --- |
| `/shop/` | `/products/` |
| `/product-category/hawk-thermal-scope-line/` | `/hawk-thermal-scope-line/` |
| `/hawk-320-640-series/` | `/support/#manuals` |
| `/my-account/` | `/contact/` |
| `/product/hawk-640-50/` | stays |
| `/blog/irarm-hemus-2026/` | stays |

  The full list is in `src/content/redirects.json`.
- [ ] Submit `https://irarm.com/sitemap.xml` again in Google Search Console.
- [ ] Send one enquiry and one job application, and answer them from the admin.

## Going back

Restore the WordPress backup. The new site's enquiries stay in its own database: export them from the admin first.
