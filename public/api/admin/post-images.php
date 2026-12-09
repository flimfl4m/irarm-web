<?php
// POST (multipart, file "image"): action=cover {id, revision} stores a post's cover | body {id, alt} stores a picture for its text and
//   answers the Markdown line to insert. POST action=remove_cover {id, revision}
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];
$in = Admin::post($u, 27 * 1048576);
$action = Admin::action($in);
$id = Admin::id($in);
$row = ContentAdmin::row('posts', $id);
if (!in_array($action, ['cover', 'body', 'remove_cover'], true)) {
    fail('bad_action', 400);
}
$s = ['path_base' => null, 'ext' => null, 'widths' => null, 'width' => null, 'height' => null];
if ($action !== 'remove_cover') {
    $p = Uploads::fileProblem($_FILES['image'] ?? null, Uploads::IMAGE_MAX_BYTES);
    if ($p !== '') {
        json_out(['ok' => false, 'errors' => ['image' => $p]], 422);
    }
    if ($action === 'cover' && (int) $row['revision'] !== Admin::id($in, 'revision')) {
        fail('conflict', 409);
    }
    try {
        $s = Uploads::storeNewsImage((string) $_FILES['image']['tmp_name'], $id);
    } catch (DomainException $x) {
        json_out(['ok' => false, 'errors' => ['image' => $x->getMessage()]], 422);
    }
}
if ($action === 'body') {
    $e = [];
    $alt = strtr(ContentInput::line($in, 'alt', 200, $e), ['[' => '(', ']' => ')']);
    $w = max(array_filter($s['widths'], static fn ($x) => $x <= 960) ?: $s['widths']);
    Audit::log($uid, 'image_upload', 'post', $id, ['name' => $row['title']]);
    json_out(['ok' => true, 'markdown' => '![' . $alt . '](' . $s['path_base'] . '.' . $w . '.' . $s['ext'] . '){' . $w . '×' . max(1, (int) round($s['height'] * $w / $s['width'])) . '}']);
}
$rev = db_tx(static function () use ($id, $in, $uid, $s): int {
    $rev = ContentAdmin::claim('posts', $id, $in, $uid);
    ContentAdmin::update('posts', $id, ['cover_path_base' => $s['path_base'], 'cover_ext' => $s['ext'], 'cover_widths' => $s['widths'] === null ? null : json_store($s['widths']), 'cover_width' => $s['width'], 'cover_height' => $s['height']]);
    return $rev;
});
Audit::log($uid, $action, 'post', $id, ['name' => $row['title']]);
$pub = $row['status'] === 'published' && $row['deleted_at'] === null ? Admin::changed() : null;
if ((string) $row['cover_path_base'] !== '') {
    Uploads::deleteImageFiles(['origin' => 'upload', 'path_base' => $row['cover_path_base']]); // seed covers are outside /uploads/ and stay
}
json_out(['ok' => true, 'revision' => $rev, 'publish' => $pub, 'cover' => News::cover(ContentAdmin::row('posts', $id))]);
