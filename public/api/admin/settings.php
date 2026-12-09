<?php
// Owners only. GET: how long enquiries are kept, and (read-only) where they are emailed. POST action=save
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user('owner');
const RETENTION = ['enquiry_retention_months' => 24, 'careers_retention_months' => 12];
if (Admin::isPost()) {
    $in = Admin::post($u);
    if (Admin::action($in) !== 'save') {
        fail('bad_action', 400);
    }
    $e = [];
    $v = [];
    foreach (RETENTION as $k => $default) {
        $v[$k] = Admin::id($in, $k);
        if ($v[$k] < 1 || $v[$k] > 120) {
            $e[$k] = 'invalid_number';
        }
    }
    if ($e) {
        json_out(['ok' => false, 'errors' => $e], 422);
    }
    foreach ($v as $k => $n) {
        setting_set($k, (string) $n);
    }
    setting_set('enquiry_purged_on', '');
    Audit::log((int) $u['id'], 'update', 'settings', null, $v);
}
$out = ['enquiries_to' => (string) (config()['mail']['to'] ?? ''), 'mail_from' => (string) (config()['mail']['from'] ?? '')];
foreach (RETENTION as $k => $default) {
    $out[$k] = (int) setting($k, (string) $default);
}
json_out(['ok' => true, 'settings' => $out]);
