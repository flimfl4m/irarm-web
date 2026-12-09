<?php
// POST (with the product's id and revision; every answer carries the new revision and the images):
//   action=upload (multipart, file "image", alt, surface) | update {image_id, alt, caption, surface} | primary {image_id}
//   | reorder {ids} | remove {image_id}
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];
$in = Admin::post($u, 27 * 1048576);
$action = Admin::action($in);
$id = Admin::id($in);
$row = ContentAdmin::row('products', $id);
$img = in_array($action, ['update', 'primary', 'remove'], true) ? db_one('SELECT * FROM product_images WHERE id = ? AND product_id = ?', [Admin::id($in, 'image_id'), $id]) : [];
if ($img === null) {
    fail('not_found', 404);
}
$e = [];
$alt = ContentInput::line($in, 'alt', 255, $e);
$caption = ContentInput::line($in, 'caption', 255, $e);
$surface = field($in, 'surface', 10) === 'paper' ? 'paper' : 'dark';
if ($e) {
    json_out(['ok' => false, 'errors' => $e], 422);
}
$stored = null;
if ($action === 'upload') {
    $p = Uploads::fileProblem($_FILES['image'] ?? null, Uploads::IMAGE_MAX_BYTES);
    if ($p !== '') {
        json_out(['ok' => false, 'errors' => ['image' => $p]], 422);
    }
    if ((int) $row['revision'] !== Admin::id($in, 'revision')) {
        fail('conflict', 409);
    }
    try {
        $stored = Uploads::storeImage((string) $_FILES['image']['tmp_name'], $id);
    } catch (DomainException $x) {
        json_out(['ok' => false, 'errors' => ['image' => $x->getMessage()]], 422);
    }
}
$rev = db_tx(static function () use ($action, $id, $in, $uid, $img, $stored, $alt, $caption, $surface, $row): int {
    $rev = ContentAdmin::claim('products', $id, $in, $uid);
    switch ($action) {
        case 'upload':
            $first = (int) db_val('SELECT COUNT(*) FROM product_images WHERE product_id = ? AND is_primary = 1', [$id]) === 0;
            db_insert("INSERT INTO product_images (product_id, path_base, ext, widths, width, height, alt, caption, surface, sort_order, is_primary, origin) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'upload')",
                [$id, $stored['path_base'], $stored['ext'], json_store($stored['widths']), $stored['width'], $stored['height'], $alt ?: $row['name'], $caption, $surface, (int) db_val('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM product_images WHERE product_id = ?', [$id]), $first ? 1 : 0]);
            break;
        case 'update':
            db_exec('UPDATE product_images SET alt = ?, caption = ?, surface = ? WHERE id = ?', [$alt ?: $row['name'], $caption, $surface, (int) $img['id']]);
            break;
        case 'primary':
            db_exec('UPDATE product_images SET is_primary = (id = ?) WHERE product_id = ?', [(int) $img['id'], $id]);
            break;
        case 'reorder':
            foreach (is_array($in['ids'] ?? null) ? array_values($in['ids']) : [] as $k => $v) {
                db_exec('UPDATE product_images SET sort_order = ? WHERE id = ? AND product_id = ?', [$k + 1, is_scalar($v) ? (int) $v : 0, $id]);
            }
            break;
        case 'remove':
            db_exec('DELETE FROM product_images WHERE id = ?', [(int) $img['id']]);
            if ((int) $img['is_primary'] === 1) {
                db_exec('UPDATE product_images SET is_primary = 1 WHERE product_id = ? ORDER BY sort_order, id LIMIT 1', [$id]);
            }
            break;
        default:
            fail('bad_action', 400);
    }
    return $rev;
});
Audit::log($uid, 'image_' . $action, 'product', $id, ['name' => $row['name']]);
$pub = $row['status'] === 'published' && $row['deleted_at'] === null ? Admin::changed() : null;
if ($action === 'remove') {
    Uploads::deleteImageFiles($img);
}
json_out(['ok' => true, 'revision' => $rev, 'publish' => $pub, 'images' => Catalog::withImages([['id' => $id]])[0]['images']]);
