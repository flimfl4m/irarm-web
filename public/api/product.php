<?php
// GET ?slug=x: one published product, with the HTML of its page. An old slug answers {"redirect":"<new slug>"}.
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

allow_methods('GET');
$slug = is_string($_GET['slug'] ?? null) ? $_GET['slug'] : '';
if (!slug_ok($slug)) {
    fail('bad_slug', 400);
}
$p = Catalog::publishedRowBySlug($slug);
if ($p === null) {
    $to = db_val("SELECT p.slug FROM slug_redirects r JOIN products p ON p.id = r.target_id WHERE r.kind = 'product' AND r.old_slug = ?", [$slug]);
    if ($to !== null && Catalog::publishedRowBySlug((string) $to) !== null) {
        json_out(['ok' => true, 'redirect' => (string) $to]);
    }
    fail('not_found', 404);
}
$p = Catalog::withImages([$p])[0];
$docs = db_all('SELECT * FROM product_documents WHERE product_id = ? ORDER BY sort_order, id', [(int) $p['id']]);
json_out(['ok' => true, 'product' => Catalog::productOut($p), 'heroHtml' => Render::hero($p, $docs), 'detailsHtml' => Render::details($p, $docs, Catalog::related($p))]);
