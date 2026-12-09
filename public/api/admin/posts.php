<?php
// GET ?q=&status=published|draft|trash&page= the list ; ?id=N one post, for the editor
// POST action=create {title} | save {id, revision, ...} | publish | unpublish | trash | restore {id} | delete {id} (owners, from the Trash)
// New posts are in the section "blog"; a post's section never changes.
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];

function post_item(array $p): array
{
    return ['id' => (int) $p['id'], 'section' => (string) $p['section'], 'slug' => (string) $p['slug'], 'path' => News::path($p), 'title' => (string) $p['title'], 'status' => (string) $p['status'], 'trashed' => $p['deleted_at'] !== null,
        'date' => substr((string) $p['published_at'], 0, 10), 'updated_at' => (string) $p['updated_at'], 'cover' => News::cover($p), 'revision' => (int) $p['revision']];
}

function post_full(int $id): array
{
    $p = ContentAdmin::row('posts', $id);
    return post_item($p) + ['excerpt' => (string) $p['excerpt'], 'body_md' => (string) $p['body_md'], 'cover_alt' => (string) $p['cover_alt'], 'meta_description' => (string) $p['meta_description'], 'related' => array_map('intval', json_decode_array($p['related_products']))];
}

if (!Admin::isPost()) {
    if (isset($_GET['id'])) {
        json_out(['ok' => true, 'post' => post_full(Admin::intQuery('id', 0, 0, PHP_INT_MAX))]);
    }
    $status = (string) ($_GET['status'] ?? '');
    $where = [$status === 'trash' ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL'];
    $params = [];
    if (in_array($status, ['published', 'draft'], true)) {
        $where[] = 'status = ?';
        $params[] = $status;
    }
    $q = trim(mb_substr(is_string($_GET['q'] ?? null) ? $_GET['q'] : '', 0, 100));
    if ($q !== '') {
        $where[] = '(title LIKE ? OR slug LIKE ? OR body_md LIKE ?)';
        array_push($params, ...array_fill(0, 3, Admin::like($q)));
    }
    $w = ' FROM posts WHERE ' . implode(' AND ', $where);
    [$page, $per, $offset] = Admin::paging(50);
    json_out(['ok' => true, 'items' => array_map('post_item', db_all('SELECT *' . $w . ' ORDER BY published_at IS NOT NULL, published_at DESC, id DESC LIMIT ' . $per . ' OFFSET ' . $offset, $params)), 'total' => (int) db_val('SELECT COUNT(*)' . $w, $params), 'page' => $page, 'per' => $per]);
}

$in = Admin::post($u);
$action = Admin::action($in);
if ($action === 'create') {
    $e = [];
    $title = ContentInput::line($in, 'title', 255, $e, true);
    if ($e) {
        json_out(['ok' => false, 'errors' => $e], 422);
    }
    $id = db_insert("INSERT INTO posts (section, slug, status, title, body_md, related_products, created_by, updated_by) VALUES ('blog', ?, 'draft', ?, '', '[]', ?, ?)", [ContentAdmin::freeSlug('posts', Slug::make($title, 110), 110, 'blog'), $title, $uid, $uid]);
    Audit::log($uid, 'create', 'post', $id, ['name' => $title]);
    json_out(['ok' => true, 'id' => $id]);
}
$id = Admin::id($in);
$row = ContentAdmin::row('posts', $id);
if ($action === 'save') {
    [$c, $e] = ContentInput::post($in, $row);
    if ($row['status'] === 'published') {
        foreach (['excerpt', 'body_md'] as $f) {
            if ($c[$f] === '') {
                $e[$f] = 'required';
            }
        }
    }
    if ($e) {
        json_out(['ok' => false, 'errors' => $e], 422);
    }
    db_tx(static function () use ($c, $id, $in, $uid, $row): void {
        ContentAdmin::claim('posts', $id, $in, $uid);
        ContentAdmin::moveSlug('post', $row, $c['slug']);
        ContentAdmin::update('posts', $id, $c);
    });
    Audit::log($uid, 'update', 'post', $id, ['name' => $c['title']]);
    $live = $row['status'] === 'published' && $row['deleted_at'] === null;
    json_out(['ok' => true, 'publish' => $live ? Admin::changed() : null, 'post' => post_full($id)]);
}
if ($action === 'delete') {
    Admin::user('owner');
    if ($row['deleted_at'] === null) {
        fail('not_in_trash', 409);
    }
    db_tx(static function () use ($id): void {
        db_exec("DELETE FROM slug_redirects WHERE kind = 'post' AND target_id = ?", [$id]);
        db_exec('DELETE FROM posts WHERE id = ?', [$id]);
    });
    Uploads::deleteNewsFiles($id);
    Audit::log($uid, 'delete', 'post', $id, ['name' => $row['title'], 'slug' => $row['slug']]);
    json_out(['ok' => true, 'publish' => Admin::changed()]);
}
$r = ContentAdmin::state($action, 'posts', 'post', $row, $uid);
if ($r === null) {
    fail('bad_action', 400);
}
json_out(['ok' => true, 'publish' => $r, 'post' => post_full($id)]);
