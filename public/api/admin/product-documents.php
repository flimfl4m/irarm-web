<?php
// POST (with the product's id and revision): action=upload (multipart, file "document", title, kind) | update {document_id, title, kind}
//   | reorder {ids} | remove {document_id}
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];
$in = Admin::post($u, 27 * 1048576);
$action = Admin::action($in);
$id = Admin::id($in);
$row = ContentAdmin::row('products', $id);
$doc = in_array($action, ['update', 'remove'], true) ? db_one('SELECT * FROM product_documents WHERE id = ? AND product_id = ?', [Admin::id($in, 'document_id'), $id]) : [];
if ($doc === null) {
    fail('not_found', 404);
}
$e = [];
$title = ContentInput::line($in, 'title', 160, $e, in_array($action, ['upload', 'update'], true));
$kind = field($in, 'kind', 20) ?: 'specification';
if (!isset(ContentInput::DOC_KINDS[$kind])) {
    $e['kind'] = 'invalid_option';
}
if ($action === 'upload' && ($p = Uploads::fileProblem($_FILES['document'] ?? null, Uploads::PDF_MAX_BYTES)) !== '') {
    $e['document'] = $p;
}
if ($e) {
    json_out(['ok' => false, 'errors' => $e], 422);
}
$stored = null;
if ($action === 'upload') {
    if ((int) $row['revision'] !== Admin::id($in, 'revision')) {
        fail('conflict', 409);
    }
    try {
        $stored = Uploads::storePdf((string) $_FILES['document']['tmp_name'], $title);
    } catch (DomainException $x) {
        json_out(['ok' => false, 'errors' => ['document' => $x->getMessage()]], 422);
    }
}
$rev = db_tx(static function () use ($action, $id, $in, $uid, $doc, $stored, $title, $kind): int {
    $rev = ContentAdmin::claim('products', $id, $in, $uid);
    switch ($action) {
        case 'upload':
            db_insert("INSERT INTO product_documents (product_id, title, kind, file_path, file_bytes, sort_order, origin) VALUES (?, ?, ?, ?, ?, ?, 'upload')",
                [$id, $title, $kind, $stored['file_path'], $stored['file_bytes'], (int) db_val('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM product_documents WHERE product_id = ?', [$id])]);
            break;
        case 'update':
            db_exec('UPDATE product_documents SET title = ?, kind = ? WHERE id = ?', [$title, $kind, (int) $doc['id']]);
            break;
        case 'reorder':
            foreach (is_array($in['ids'] ?? null) ? array_values($in['ids']) : [] as $k => $v) {
                db_exec('UPDATE product_documents SET sort_order = ? WHERE id = ? AND product_id = ?', [$k + 1, is_scalar($v) ? (int) $v : 0, $id]);
            }
            break;
        case 'remove':
            db_exec('DELETE FROM product_documents WHERE id = ?', [(int) $doc['id']]);
            break;
        default:
            fail('bad_action', 400);
    }
    return $rev;
});
Audit::log($uid, 'document_' . $action, 'product', $id, ['name' => $row['name']]);
$pub = $row['status'] === 'published' && $row['deleted_at'] === null ? Admin::changed() : null;
if ($action === 'remove') {
    Uploads::deleteDocFile($doc);
}
json_out(['ok' => true, 'revision' => $rev, 'publish' => $pub, 'documents' => array_map(static fn ($d) => ['id' => (int) $d['id'], 'title' => (string) $d['title'], 'kind' => (string) $d['kind'], 'file_path' => (string) $d['file_path'], 'file_bytes' => (int) $d['file_bytes']],
    db_all('SELECT * FROM product_documents WHERE product_id = ? ORDER BY sort_order, id', [$id]))]);
