<?php
// GET ?form=&status=&q=&page=    the inbox (status: new | handled | spam | all)
// GET ?id=N                      one enquiry
// GET ?export=csv&form=&status=  CSV download
// POST action=handled | reopen | spam | note {id, note} | delete {id}
// Enquiries older than the months set in Settings are purged with their files (at most once a day, on any inbox read).
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
$uid = (int) $u['id'];

/** Delete enquiries and their CV files; the file rows go with the enquiry. */
function remove_enquiries(string $where, array $params): int
{
    $files = db_all('SELECT f.stored_name FROM enquiry_files f JOIN enquiries e ON e.id = f.enquiry_id WHERE ' . $where, $params);
    $n = db_exec('DELETE e FROM enquiries e WHERE ' . $where, $params);
    foreach ($files as $f) {
        Uploads::deleteCv((string) $f['stored_name']);
    }
    return $n;
}

function purge_old(): void
{
    if (setting('enquiry_purged_on', '') === gmdate('Y-m-d')) {
        return;
    }
    foreach (["e.form <> 'careers'" => (int) setting('enquiry_retention_months', '24'), "e.form = 'careers'" => (int) setting('careers_retention_months', '12')] as $which => $months) {
        if ($months >= 1 && ($n = remove_enquiries($which . ' AND e.created_at < UTC_TIMESTAMP() - INTERVAL ' . $months . ' MONTH', [])) > 0) {
            Audit::log(null, 'purge', 'enquiry', null, ['deleted' => $n, 'months' => $months]);
        }
    }
    setting_set('enquiry_purged_on', gmdate('Y-m-d'));
}

function enquiry_out(array $r, bool $full): array
{
    $topic = json_decode_array($r['extra'])['topic'] ?? null;
    $o = [
        'id' => (int) $r['id'], 'form' => (string) $r['form'], 'form_label' => Forms::FORM_LABELS[$r['form']] ?? $r['form'], 'status' => (string) $r['status'], 'name' => (string) $r['name'], 'email' => (string) $r['email'],
        'about' => $r['product_name'] ?? $r['subject'] ?? (Forms::POSITIONS[$r['position']] ?? null) ?? (Forms::TOPICS[$topic] ?? null), 'created_at' => (string) $r['created_at'], 'mail_sent' => (int) $r['mail_sent'] === 1,
    ];
    return !$full ? $o : $o + [
        'phone' => $r['phone'], 'subject' => $r['subject'], 'product_name' => $r['product_name'], 'serial' => $r['serial'], 'position' => Forms::POSITIONS[$r['position']] ?? $r['position'], 'topic' => Forms::TOPICS[$topic] ?? null,
        'message' => $r['message'], 'page_path' => $r['page_path'], 'admin_note' => (string) $r['admin_note'], 'handled_at' => $r['handled_at'],
        'handled_by' => $r['handled_by'] === null ? null : db_val('SELECT name FROM admin_users WHERE id = ?', [(int) $r['handled_by']]),
        'files' => array_map(static fn ($f) => ['id' => (int) $f['id'], 'name' => (string) $f['original_name'], 'bytes' => (int) $f['bytes']], db_all('SELECT * FROM enquiry_files WHERE enquiry_id = ?', [(int) $r['id']])),
    ];
}

function filters(): array
{
    $where = [];
    $params = [];
    $status = (string) ($_GET['status'] ?? 'new');
    if (in_array($status, ['new', 'handled', 'spam'], true)) {
        $where[] = 'status = ?';
        $params[] = $status;
    }
    $form = (string) ($_GET['form'] ?? '');
    if (isset(Forms::FORM_LABELS[$form])) {
        $where[] = 'form = ?';
        $params[] = $form;
    }
    $q = trim(mb_substr((string) ($_GET['q'] ?? ''), 0, 100));
    if ($q !== '') {
        $like = Admin::like($q);
        $where[] = '(name LIKE ? OR email LIKE ? OR subject LIKE ? OR message LIKE ? OR product_name LIKE ?)';
        array_push($params, $like, $like, $like, $like, $like);
    }
    return [$where ? ' WHERE ' . implode(' AND ', $where) : '', $params];
}

if (!Admin::isPost()) {
    purge_old();
    if (isset($_GET['id'])) {
        $r = db_one('SELECT * FROM enquiries WHERE id = ?', [Admin::intQuery('id', 0, 0, PHP_INT_MAX)]);
        if ($r === null) {
            fail('not_found', 404);
        }
        json_out(['ok' => true, 'enquiry' => enquiry_out($r, true)]);
    }
    [$where, $params] = filters();
    if (($_GET['export'] ?? '') === 'csv') {
        Audit::log($uid, 'export', 'enquiry', null);
        $rows = db_all('SELECT * FROM enquiries' . $where . ' ORDER BY created_at DESC LIMIT 20000', $params);
        Admin::csvOut('irarm-enquiries-' . gmdate('Y-m-d') . '.csv',
            ['id', 'received (UTC)', 'form', 'status', 'name', 'email', 'phone', 'subject', 'product', 'serial', 'position', 'message', 'page', 'note'],
            array_map(static fn ($r) => [$r['id'], $r['created_at'], Forms::FORM_LABELS[$r['form']] ?? $r['form'], $r['status'], $r['name'], $r['email'], $r['phone'], $r['subject'], $r['product_name'], $r['serial'],
                Forms::POSITIONS[$r['position']] ?? $r['position'], $r['message'], $r['page_path'], $r['admin_note']], $rows));
    }
    [$page, $per, $offset] = Admin::paging(25);
    $total = (int) db_val('SELECT COUNT(*) FROM enquiries' . $where, $params);
    $rows = db_all('SELECT * FROM enquiries' . $where . ' ORDER BY created_at DESC, id DESC LIMIT ' . $per . ' OFFSET ' . $offset, $params);
    $counts = db_one("SELECT SUM(status = 'new') AS new, SUM(status = 'handled') AS handled, SUM(status = 'spam') AS spam FROM enquiries") ?? [];
    json_out([
        'ok' => true,
        'items' => array_map(static fn ($r) => enquiry_out($r, false), $rows),
        'total' => $total,
        'page' => $page,
        'per' => $per,
        'counts' => array_map('intval', $counts),
        'forms' => Forms::FORM_LABELS,
    ]);
}

$in = Admin::post($u);
$id = Admin::id($in);
$row = db_one('SELECT * FROM enquiries WHERE id = ?', [$id]);
if ($row === null) {
    fail('not_found', 404);
}
switch (Admin::action($in)) {
    case 'handled':
        db_exec("UPDATE enquiries SET status = 'handled', handled_by = ?, handled_at = UTC_TIMESTAMP() WHERE id = ?", [$uid, $id]);
        Audit::log($uid, 'handled', 'enquiry', $id);
        break;
    case 'reopen':
        db_exec("UPDATE enquiries SET status = 'new', handled_by = NULL, handled_at = NULL WHERE id = ?", [$id]);
        Audit::log($uid, 'reopen', 'enquiry', $id);
        break;
    case 'spam':
        db_exec("UPDATE enquiries SET status = 'spam', handled_by = ?, handled_at = UTC_TIMESTAMP() WHERE id = ?", [$uid, $id]);
        Audit::log($uid, 'spam', 'enquiry', $id);
        break;
    case 'note':
        $e = [];
        $note = ContentInput::lines($in, 'note', 5000, $e);
        if ($e) {
            json_out(['ok' => false, 'errors' => $e], 422);
        }
        db_exec('UPDATE enquiries SET admin_note = ? WHERE id = ?', [$note === '' ? null : $note, $id]);
        Audit::log($uid, 'note', 'enquiry', $id);
        break;
    case 'delete':
        remove_enquiries('e.id = ?', [$id]);
        Audit::log($uid, 'delete', 'enquiry', $id, ['form' => $row['form']]);
        json_out(['ok' => true]);
    default:
        fail('bad_action', 400);
}
json_out(['ok' => true, 'enquiry' => enquiry_out((array) db_one('SELECT * FROM enquiries WHERE id = ?', [$id]), true)]);
