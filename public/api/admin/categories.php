<?php
// GET every line with its product counts
// POST action=create {name, intro_md} | save {id, name, intro_md, visible} | reorder {ids} | delete {id} (only when no product uses it)
// A line's slug is fixed once created. Only the four seed lines have a page of their own.
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];

function line_fields(array $in): array
{
    $e = [];
    $f = ['name' => ContentInput::line($in, 'name', 120, $e, true), 'intro_md' => ContentInput::lines($in, 'intro_md', 4000, $e) ?: null];
    if ($e) {
        json_out(['ok' => false, 'errors' => $e], 422);
    }
    return $f;
}

if (!Admin::isPost()) {
    $pages = (array) (Publisher::build()['linePages'] ?? []);
    json_out(['ok' => true, 'items' => array_map(static fn ($c) => ['id' => (int) $c['id'], 'slug' => (string) $c['slug'], 'name' => (string) $c['name'], 'intro_md' => (string) $c['intro_md'], 'visible' => (int) $c['is_visible'] === 1, 'products' => (int) $c['n'], 'trashed' => (int) $c['t'], 'page' => in_array($c['slug'], $pages, true)],
        db_all('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.deleted_at IS NULL) AS n, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.deleted_at IS NOT NULL) AS t FROM categories c ORDER BY c.sort_order, c.id'))]);
}

$in = Admin::post($u);
$id = Admin::id($in);
switch (Admin::action($in)) {
    case 'create': {
        $f = line_fields($in);
        $slug = Slug::make($f['name'], 80);
        if ($slug === '' || db_val('SELECT id FROM categories WHERE slug = ?', [$slug]) !== null) {
            json_out(['ok' => false, 'errors' => ['name' => 'slug_taken']], 422);
        }
        $new = db_insert('INSERT INTO categories (slug, name, intro_md, sort_order, is_visible) VALUES (?, ?, ?, ?, 1)', [$slug, $f['name'], $f['intro_md'], (int) db_val('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories')]);
        Audit::log($uid, 'create', 'line', $new, ['name' => $f['name']]);
        json_out(['ok' => true, 'id' => $new]);
    }
    case 'save': {
        $row = ContentAdmin::row('categories', $id);
        $f = line_fields($in);
        $visible = empty($in['visible']) ? 0 : 1;
        db_exec('UPDATE categories SET name = ?, intro_md = ?, is_visible = ? WHERE id = ?', [$f['name'], $f['intro_md'], $visible, $id]);
        Audit::log($uid, 'update', 'line', $id, ['name' => $f['name'], 'visible' => $visible === 1]);
        json_out(['ok' => true, 'publish' => Admin::changed()]);
    }
    case 'reorder': {
        $ids = array_values(array_map('intval', is_array($in['ids'] ?? null) ? $in['ids'] : []));
        $all = array_map(static fn ($r) => (int) $r['id'], db_all('SELECT id FROM categories'));
        sort($all);
        $check = $ids;
        sort($check);
        if ($check !== $all) {
            fail('invalid', 400);
        }
        db_tx(static function () use ($ids): void {
            foreach ($ids as $i => $cid) {
                db_exec('UPDATE categories SET sort_order = ? WHERE id = ?', [$i + 1, $cid]);
            }
        });
        Audit::log($uid, 'reorder', 'line', null, ['ids' => $ids]);
        json_out(['ok' => true, 'publish' => Admin::changed()]);
    }
    case 'delete': {
        $row = db_one('SELECT * FROM categories WHERE id = ?', [$id]);
        if ($row === null) {
            fail('not_found', 404);
        }
        if ((int) db_val('SELECT COUNT(*) FROM products WHERE category_id = ?', [$id]) > 0) {
            fail('line_not_empty', 409);
        }
        db_exec('DELETE FROM categories WHERE id = ?', [$id]);
        Audit::log($uid, 'delete', 'line', $id, ['name' => $row['name'], 'slug' => $row['slug']]);
        json_out(['ok' => true, 'publish' => Admin::changed()]);
    }
    default:
        fail('bad_action', 400);
}
