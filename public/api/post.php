<?php
// GET ?section=blog&slug=x: one published post, with the HTML of its page. An old slug answers {"redirect":"<address>"}.
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

allow_methods('GET');
$slug = is_string($_GET['slug'] ?? null) ? $_GET['slug'] : '';
$section = is_string($_GET['section'] ?? null) ? $_GET['section'] : 'blog';
if (!post_slug_ok($slug) || !in_array($section, News::SECTIONS, true)) {
    fail('bad_slug', 400);
}
$p = News::find($section, $slug);
if ($p === null) {
    $to = db_one("SELECT p.section, p.slug FROM slug_redirects r JOIN posts p ON p.id = r.target_id WHERE r.kind = 'post' AND r.old_slug = ?", [$slug]);
    if ($to !== null && News::find((string) $to['section'], (string) $to['slug']) !== null) {
        json_out(['ok' => true, 'redirect' => News::path($to)]);
    }
    fail('not_found', 404);
}
json_out(['ok' => true, 'post' => News::postOut($p), 'bodyHtml' => Render::post($p)]);
