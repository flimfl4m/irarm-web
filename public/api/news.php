<?php
// GET ?limit=3&before=<UTC datetime>: {revision, posts, listHtml, counts}; counts are the lines' product counts.
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

allow_methods('GET');
list_headers();
$limit = is_string($_GET['limit'] ?? null) && preg_match('/^[0-9]{1,3}$/D', $_GET['limit']) === 1 ? (int) $_GET['limit'] : 0;
$before = is_string($_GET['before'] ?? null) && preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?: [0-9:]{8})?$/D', $_GET['before']) === 1 ? $_GET['before'] : null;
$posts = News::published($limit, $before);
list_out(['ok' => true, 'revision' => (int) setting('content_revision', '1'), 'posts' => array_map([News::class, 'itemOut'], $posts), 'listHtml' => Render::postList($posts), 'counts' => Catalog::counts()]);
