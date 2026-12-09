<?php
// POST {profile: lite | news, markdown}: the HTML the public page would show.
// POST {profile: schematic, schematic_model, schematic_variant, schematic_labels, name}: the still with its labels.
declare(strict_types=1);
require dirname(__DIR__) . '/bootstrap.php';
Admin::start();
$in = Admin::post(Admin::user());
$e = [];
$profile = field($in, 'profile', 10);
if ($profile === 'schematic') {
    [$m, $v, $labels] = ContentInput::schematic($in, $e);
    json_out(['ok' => true, 'html' => $m === null ? '' : Render::schematic($m, (string) $v, json_decode_array($labels), ContentInput::line($in, 'name', 160, $e) ?: 'product')]);
}
$md = ContentInput::lines($in, 'markdown', 200000, $e);
json_out(['ok' => true, 'html' => $profile === 'news' ? Markdown::news($md) : Markdown::lite($md)]);
