<?php
// GET ?q=&line=&status=published|draft|trash&page=   the list (the Trash only with status=trash)
// GET ?id=N                                          one product, for the editor
// GET ?options=1                                     id, name and line of every product not in the Trash (related products)
// POST action=create {name, category_id} | save {id, revision, ...} | duplicate | publish | unpublish | trash | restore {id}
//      | reorder {category_id, ids} | delete {id} (owners, from the Trash)
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];

function product_item(array $p): array
{
    return [
        'id' => (int) $p['id'], 'slug' => (string) $p['slug'], 'name' => (string) $p['name'], 'family' => (string) $p['family'], 'category_id' => (int) $p['category_id'], 'line' => (string) $p['line_name'],
        'status' => (string) $p['status'], 'trashed' => $p['deleted_at'] !== null, 'updated_at' => (string) $p['updated_at'], 'image' => $p['images'][0] ?? null, 'revision' => (int) $p['revision'],
    ];
}

function product_full(int $id): array
{
    $p = db_one('SELECT p.*, c.name AS line_name, c.slug AS line_slug FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?', [$id]);
    if ($p === null) {
        fail('not_found', 404);
    }
    $p = Catalog::withImages([$p])[0];
    $o = product_item($p);
    foreach (['sku', 'summary', 'seo_title', 'description_md', 'sensor', 'size_text', 'schematic_model', 'schematic_variant', 'video_url'] as $f) {
        $o[$f] = (string) $p[$f];
    }
    foreach (['lens_mm', 'fov_h', 'fov_v', 'optical_mag', 'weight_g'] as $f) {
        $o[$f] = $p[$f] === null ? '' : Render::n($p[$f]);
    }
    return $o + [
        'specs' => json_decode_array($p['specs']), 'tables' => json_decode_array($p['tables']), 'schematic_labels' => (object) json_decode_array($p['schematic_labels']), 'images' => $p['images'],
        'documents' => array_map(static fn ($d) => ['id' => (int) $d['id'], 'title' => (string) $d['title'], 'kind' => (string) $d['kind'], 'file_path' => (string) $d['file_path'], 'file_bytes' => (int) $d['file_bytes']],
            db_all('SELECT * FROM product_documents WHERE product_id = ? ORDER BY sort_order, id', [$id])),
        'related' => array_map(static fn ($r) => (int) $r['related_id'], db_all('SELECT related_id FROM product_related WHERE product_id = ? ORDER BY sort_order', [$id])),
        'ever_published' => $p['published_at'] !== null,
    ];
}

if (!Admin::isPost()) {
    if (isset($_GET['id'])) {
        json_out(['ok' => true, 'product' => product_full(Admin::intQuery('id', 0, 0, PHP_INT_MAX))]);
    }
    if (isset($_GET['options'])) {
        json_out(['ok' => true, 'items' => db_all('SELECT p.id, p.name, c.name AS line FROM products p JOIN categories c ON c.id = p.category_id WHERE p.deleted_at IS NULL ORDER BY c.sort_order, p.sort_order, p.id')]);
    }
    $status = (string) ($_GET['status'] ?? '');
    $where = [$status === 'trash' ? 'p.deleted_at IS NOT NULL' : 'p.deleted_at IS NULL'];
    $params = [];
    if (in_array($status, ['published', 'draft'], true)) {
        $where[] = 'p.status = ?';
        $params[] = $status;
    }
    if (($line = Admin::intQuery('line', 0, 0, PHP_INT_MAX)) > 0) {
        $where[] = 'p.category_id = ?';
        $params[] = $line;
    }
    $q = trim(mb_substr(is_string($_GET['q'] ?? null) ? $_GET['q'] : '', 0, 100));
    if ($q !== '') {
        $where[] = '(p.name LIKE ? OR p.slug LIKE ? OR p.sku LIKE ? OR p.summary LIKE ?)';
        array_push($params, ...array_fill(0, 4, Admin::like($q)));
    }
    $w = ' FROM products p JOIN categories c ON c.id = p.category_id WHERE ' . implode(' AND ', $where);
    [$page, $per, $offset] = Admin::paging(100);
    $rows = db_all('SELECT p.*, c.name AS line_name' . $w . ' ORDER BY c.sort_order, c.id, p.sort_order, p.id LIMIT ' . $per . ' OFFSET ' . $offset, $params);
    json_out(['ok' => true, 'items' => array_map('product_item', Catalog::withImages($rows)), 'total' => (int) db_val('SELECT COUNT(*)' . $w, $params), 'page' => $page, 'per' => $per]);
}

$in = Admin::post($u);
$action = Admin::action($in);
if ($action === 'create') {
    $e = [];
    $name = ContentInput::line($in, 'name', 160, $e, true);
    $line = Admin::id($in, 'category_id');
    if (db_val('SELECT id FROM categories WHERE id = ?', [$line]) === null) {
        $e['category_id'] = 'required';
    }
    if ($e) {
        json_out(['ok' => false, 'errors' => $e], 422);
    }
    $id = db_insert("INSERT INTO products (slug, category_id, status, name, specs, `tables`, sort_order, created_by, updated_by) VALUES (?, ?, 'draft', ?, '[]', '[]', ?, ?, ?)",
        [ContentAdmin::freeSlug('products', Slug::make($name, 80), 80), $line, $name, (int) db_val('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM products WHERE category_id = ?', [$line]), $uid, $uid]);
    Audit::log($uid, 'create', 'product', $id, ['name' => $name]);
    json_out(['ok' => true, 'id' => $id]);
}
if ($action === 'reorder') {
    $line = Admin::id($in, 'category_id');
    $ids = array_map('intval', array_filter(is_array($in['ids'] ?? null) ? array_values($in['ids']) : [], 'is_scalar'));
    $all = array_map(static fn ($r) => (int) $r['id'], db_all('SELECT id FROM products WHERE category_id = ? AND deleted_at IS NULL', [$line]));
    if (count($ids) !== count($all) || array_diff($all, $ids)) {
        fail('conflict', 409); // a product was added or moved meanwhile
    }
    db_tx(static function () use ($ids): void {
        foreach ($ids as $k => $pid) {
            db_exec('UPDATE products SET sort_order = ?, updated_at = updated_at WHERE id = ?', [$k + 1, $pid]);
        }
    });
    Audit::log($uid, 'reorder', 'product', null, ['line' => $line]);
    json_out(['ok' => true, 'publish' => Admin::changed()]);
}

$id = Admin::id($in);
$row = ContentAdmin::row('products', $id);
if ($action === 'save') {
    [$c, $e] = ContentInput::product($in, $row);
    if ($row['status'] === 'published' && $c['summary'] === '') {
        $e['summary'] = 'required';
    }
    if ($e) {
        json_out(['ok' => false, 'errors' => $e], 422);
    }
    $related = ContentInput::productIds($in['related'] ?? [], 4, $id);
    db_tx(static function () use ($c, $id, $in, $uid, $row, $related): void {
        ContentAdmin::claim('products', $id, $in, $uid);
        ContentAdmin::moveSlug('product', $row, $c['slug']);
        if ($c['category_id'] !== (int) $row['category_id']) {
            $c['sort_order'] = (int) db_val('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM products WHERE category_id = ?', [$c['category_id']]);
        }
        ContentAdmin::update('products', $id, $c);
        db_exec('DELETE FROM product_related WHERE product_id = ?', [$id]);
        foreach ($related as $k => $r) {
            db_exec('INSERT INTO product_related (product_id, related_id, sort_order) VALUES (?, ?, ?)', [$id, $r, $k + 1]);
        }
    });
    Audit::log($uid, 'update', 'product', $id, ['name' => $c['name']] + ($c['slug'] !== $row['slug'] ? ['slug' => $row['slug'] . ' → ' . $c['slug']] : []));
    $live = $row['status'] === 'published' && $row['deleted_at'] === null;
    json_out(['ok' => true, 'publish' => $live ? Admin::changed() : null, 'product' => product_full($id)]);
}
if ($action === 'duplicate') {
    $new = db_tx(static function () use ($row, $id, $uid): int {
        $copy = array_diff_key($row, array_flip(['id', 'created_at', 'updated_at']));
        $copy = ['slug' => ContentAdmin::freeSlug('products', Slug::make($row['name'] . ' copy', 80), 80), 'name' => mb_substr((string) $row['name'], 0, 150) . ' (copy)', 'seo_title' => null, 'status' => 'draft', 'sku' => null, 'revision' => 1,
            'published_at' => null, 'deleted_at' => null, 'created_by' => $uid, 'updated_by' => $uid, 'sort_order' => (int) db_val('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM products WHERE category_id = ?', [(int) $row['category_id']])] + $copy;
        $new = db_insert('INSERT INTO products (`' . implode('`, `', array_keys($copy)) . '`) VALUES (' . implode(', ', array_fill(0, count($copy), '?')) . ')', array_values($copy));
        foreach (db_all('SELECT * FROM product_images WHERE product_id = ?', [$id]) as $i) {
            $i = ['product_id' => $new] + Uploads::copyImage($i, $new);
            unset($i['id']);
            db_insert('INSERT INTO product_images (' . implode(', ', array_keys($i)) . ') VALUES (' . implode(', ', array_fill(0, count($i), '?')) . ')', array_values($i));
        }
        foreach (db_all('SELECT * FROM product_documents WHERE product_id = ?', [$id]) as $d) {
            $d = ['product_id' => $new] + Uploads::copyDoc($d);
            unset($d['id']);
            db_insert('INSERT INTO product_documents (' . implode(', ', array_keys($d)) . ') VALUES (' . implode(', ', array_fill(0, count($d), '?')) . ')', array_values($d));
        }
        db_exec('INSERT INTO product_related (product_id, related_id, sort_order) SELECT ?, related_id, sort_order FROM product_related WHERE product_id = ?', [$new, $id]);
        return $new;
    });
    Audit::log($uid, 'duplicate', 'product', $new, ['from' => $row['name']]);
    json_out(['ok' => true, 'id' => $new]);
}
if ($action === 'delete') {
    Admin::user('owner');
    if ($row['deleted_at'] === null) {
        fail('not_in_trash', 409);
    }
    $images = db_all('SELECT * FROM product_images WHERE product_id = ?', [$id]);
    $docs = db_all('SELECT * FROM product_documents WHERE product_id = ?', [$id]);
    db_tx(static function () use ($id): void {
        db_exec("DELETE FROM slug_redirects WHERE kind = 'product' AND target_id = ?", [$id]);
        db_exec('DELETE FROM products WHERE id = ?', [$id]);
    });
    array_map([Uploads::class, 'deleteImageFiles'], $images);
    array_map([Uploads::class, 'deleteDocFile'], $docs);
    Uploads::pruneFolder('products', $id);
    Audit::log($uid, 'delete', 'product', $id, ['name' => $row['name'], 'slug' => $row['slug']]);
    json_out(['ok' => true, 'publish' => Admin::changed()]);
}
$r = ContentAdmin::state($action, 'products', 'product', $row, $uid);
if ($r === null) {
    fail('bad_action', 400);
}
json_out(['ok' => true, 'publish' => $r, 'product' => product_full($id)]);
