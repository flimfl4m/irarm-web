<?php
// GET: the catalogue ({revision, lines}); ?line=<slug> one line; ?page=1 the /products/ page's HTML as well.
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

allow_methods('GET');
list_headers();
$slug = is_string($_GET['line'] ?? null) ? $_GET['line'] : null;
if ($slug !== null && !slug_ok($slug)) {
    fail('bad_slug', 400);
}
$lines = Catalog::lines();
$out = ['ok' => true, 'revision' => (int) setting('content_revision', '1')];
if ($slug !== null) {
    foreach ($lines as $l) {
        if ($l['slug'] === $slug) {
            $o = Catalog::lineOut($l);
            list_out($out + ['line' => $o + ['lineupHtml' => Render::lineup($o)]]);
        }
    }
    fail('not_found', 404);
}
$products = Catalog::published();
$out['lines'] = array_map(static fn ($l) => Catalog::lineOut($l, array_values(array_filter($products, static fn ($p) => (int) $p['category_id'] === (int) $l['id']))), $lines);
if (($_GET['page'] ?? '') === '1') {
    $out['html'] = Render::catalogue($lines, $products);
}
list_out($out);
