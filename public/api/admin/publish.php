<?php
// POST: rewrite every published page ("Republish all pages").
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$u = Admin::user();
Admin::post($u);
$r = Admin::changed();
Audit::log((int) $u['id'], 'republish', 'site', null, $r);
json_out(['ok' => $r['ok'], 'publish' => $r, 'publisher' => Publisher::status()], $r['ok'] ? 200 : 503);
