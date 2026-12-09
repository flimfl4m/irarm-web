<?php
// Checks for what the admin saves: products and posts. Every method returns [clean values, errors field => code].
declare(strict_types=1);

final class ContentInput
{
    public const DOC_KINDS = ['specification' => 'Specification', 'manual' => 'User manual', 'firmware' => 'Firmware', 'other' => 'Other'];

    /** Text with several lines, control characters dropped, line ends as \n. */
    public static function lines(array $in, string $name, int $max, array &$e): string
    {
        $v = is_string($in[$name] ?? null) ? $in[$name] : '';
        if (!mb_check_encoding($v, 'UTF-8')) {
            $v = mb_convert_encoding($v, 'UTF-8', 'UTF-8');
        }
        $v = trim((string) preg_replace('~[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]~', '', str_replace(["\r\n", "\r"], "\n", $v)));
        if (mb_strlen($v) > $max) {
            $e[$name] = 'too_long';
        }
        return $v;
    }

    /** One line of text. */
    public static function line(array $in, string $name, int $max, array &$e, bool $required = false): string
    {
        $v = trim((string) preg_replace('~[\x00-\x1F\x7F]+~', ' ', field($in, $name, $max + 1)));
        if ($v === '' && $required) {
            $e[$name] = 'required';
        } elseif (mb_strlen($v) > $max) {
            $e[$name] = 'too_long';
        }
        return $v;
    }

    private static function cell($v, int $max = 400): string
    {
        return is_scalar($v) ? mb_substr(trim((string) preg_replace('~[\x00-\x1F\x7F]+~', ' ', (string) $v)), 0, $max) : '';
    }

    private static function number(array $in, string $name, float $min, float $max, int $decimals, array &$e): ?string
    {
        $v = str_replace(',', '.', field($in, $name, 20));
        if ($v === '') {
            return null;
        }
        if (preg_match('~^[0-9]{1,6}(\.[0-9]{1,3})?$~D', $v) !== 1 || (float) $v < $min || (float) $v > $max) {
            $e[$name] = 'invalid_number';
            return null;
        }
        return number_format((float) $v, $decimals, '.', '');
    }

    /** Groups of label/value rows, or of plain list items. Empty rows and groups are dropped. */
    public static function specs($in, array &$e): array
    {
        $out = [];
        foreach (array_slice(is_array($in) ? array_values($in) : [], 0, 20) as $g) {
            if (!is_array($g)) {
                continue;
            }
            $title = self::cell($g['title'] ?? '', 120);
            if (array_key_exists('list', $g)) {
                $list = array_values(array_filter(array_map([self::class, 'cell'], array_slice((array) $g['list'], 0, 80)), 'strlen'));
                if ($list) {
                    $out[] = ['title' => $title ?: 'Features', 'list' => $list];
                }
                continue;
            }
            $rows = [];
            foreach (array_slice((array) ($g['rows'] ?? []), 0, 80) as $r) {
                $r = array_values((array) $r);
                $pair = [self::cell($r[0] ?? '', 160), self::cell($r[1] ?? '')];
                if ($pair[0] !== '' && $pair[1] !== '') {
                    $rows[] = $pair;
                } elseif ($pair[0] !== '' || $pair[1] !== '') {
                    $e['specs'] = 'half_row';
                }
            }
            if ($rows) {
                $out[] = ['title' => $title ?: 'Information', 'rows' => $rows];
            }
        }
        return $out;
    }

    /** Titled tables: every row is as wide as the header. */
    public static function tables($in): array
    {
        $out = [];
        foreach (array_slice(is_array($in) ? array_values($in) : [], 0, 10) as $t) {
            $cols = is_array($t) ? array_map(static fn ($c) => self::cell($c, 120), array_slice(array_values((array) ($t['columns'] ?? [])), 0, 12)) : [];
            $rows = [];
            foreach (array_slice((array) ($t['rows'] ?? []), 0, 60) as $r) {
                $r = array_slice(array_pad(array_map([self::class, 'cell'], array_values((array) $r)), count($cols), ''), 0, count($cols));
                if (implode('', $r) !== '') {
                    $rows[] = $r;
                }
            }
            if ($cols && $rows) {
                $note = self::cell($t['note'] ?? '', 400);
                $out[] = ['title' => self::cell($t['title'] ?? '', 160) ?: 'Table', 'columns' => $cols, 'rows' => $rows] + ($note !== '' ? ['note' => $note] : []);
            }
        }
        return $out;
    }

    public static function product(array $in, array $row): array
    {
        $e = [];
        $c = [
            'name' => self::line($in, 'name', 160, $e, true), 'family' => self::line($in, 'family', 60, $e), 'sku' => self::line($in, 'sku', 60, $e) ?: null,
            'summary' => self::line($in, 'summary', 200, $e), 'seo_title' => self::line($in, 'seo_title', 190, $e) ?: null, 'description_md' => self::lines($in, 'description_md', 20000, $e),
            'lens_mm' => self::number($in, 'lens_mm', 1, 999, 1, $e), 'fov_h' => self::number($in, 'fov_h', 0.1, 180, 2, $e), 'fov_v' => self::number($in, 'fov_v', 0.1, 180, 2, $e),
            'optical_mag' => self::number($in, 'optical_mag', 0.1, 99, 1, $e), 'weight_g' => self::number($in, 'weight_g', 1, 99999, 0, $e), 'size_text' => self::line($in, 'size_text', 80, $e) ?: null,
        ];
        // Imported summaries may be longer than the editor's limit: they stay as they are until someone changes them.
        if (($e['summary'] ?? '') === 'too_long' && field($in, 'summary', 400) === (string) $row['summary']) {
            unset($e['summary']);
            $c['summary'] = (string) $row['summary'];
        }
        $c['sensor'] = field($in, 'sensor', 10) ?: null;
        if ($c['sensor'] !== null && !in_array($c['sensor'], ['320', '640'], true)) {
            $e['sensor'] = 'invalid_option';
        }
        $c['category_id'] = Admin::id($in, 'category_id');
        if (db_val('SELECT id FROM categories WHERE id = ?', [$c['category_id']]) === null) {
            $e['category_id'] = 'required';
        }
        $c['slug'] = self::slug($in, (string) $row['slug'], $c['name'], 80, $e);
        if (!isset($e['slug']) && $c['slug'] !== $row['slug']) {
            if (Catalog::reserved($c['slug'])) {
                $e['slug'] = 'slug_reserved';
            } elseif (db_val('SELECT id FROM products WHERE slug = ? AND id <> ?', [$c['slug'], (int) $row['id']]) !== null) {
                $e['slug'] = 'slug_taken';
            }
        }
        $c['specs'] = json_store(self::specs($in['specs'] ?? [], $e));
        $c['tables'] = json_store(self::tables($in['tables'] ?? []));
        $c['video_url'] = field($in, 'video_url', 255) ?: null;
        if ($c['video_url'] !== null && Render::videoEmbed($c['video_url']) === null) {
            $e['video_url'] = 'invalid_video';
        }
        [$c['schematic_model'], $c['schematic_variant'], $c['schematic_labels']] = self::schematic($in, $e);
        return [$c, $e];
    }

    /** @return array{0:?string,1:?string,2:?string} */
    public static function schematic(array $in, array &$e): array
    {
        $model = field($in, 'schematic_model', 20);
        if ($model === '') {
            return [null, null, null];
        }
        $m = Publisher::build()['schematics'][$model] ?? null;
        $variant = field($in, 'schematic_variant', 10);
        if (!is_array($m) || !isset($m['stills'][$variant])) {
            $e[is_array($m) ? 'schematic_variant' : 'schematic_model'] = 'invalid_option';
            return [null, null, null];
        }
        $labels = [];
        foreach ($m['parts'] as $part) {
            $t = self::cell(((array) ($in['schematic_labels'] ?? []))[$part['key']] ?? '', 200);
            if ($t !== '') {
                $labels[$part['key']] = $t;
            }
        }
        return [$model, $variant, json_store((object) $labels)];
    }

    /** An unchanged slug is kept (two live ones hold an underscore); a new one is lower-case words and hyphens. */
    private static function slug(array $in, string $current, string $name, int $max, array &$e): string
    {
        $s = field($in, 'slug', 200);
        if ($s === '') {
            $s = Slug::make($name, $max);
        }
        if ($s !== $current && preg_match('~^[a-z0-9]+(?:-[a-z0-9]+)*$~D', $s) !== 1) {
            $e['slug'] = $s === '' ? 'required' : 'invalid_slug';
        } elseif (strlen($s) > $max && $s !== $current) {
            $e['slug'] = 'too_long';
        }
        return $s;
    }

    /** Related items: existing product ids other than $self, in order, at most $max. */
    public static function productIds($in, int $max, int $self = 0): array
    {
        $ids = [];
        foreach (is_array($in) ? $in : [] as $v) {
            $id = is_scalar($v) ? (int) $v : 0;
            if ($id > 0 && $id !== $self && !in_array($id, $ids, true) && db_val('SELECT id FROM products WHERE id = ?', [$id]) !== null) {
                $ids[] = $id;
            }
        }
        return array_slice($ids, 0, $max);
    }

    public static function post(array $in, array $row): array
    {
        $e = [];
        $c = [
            'title' => self::line($in, 'title', 255, $e, true), 'excerpt' => self::line($in, 'excerpt', 500, $e), 'body_md' => self::lines($in, 'body_md', 200000, $e),
            'cover_alt' => self::line($in, 'cover_alt', 255, $e), 'meta_description' => self::line($in, 'meta_description', 320, $e) ?: null,
            'related_products' => json_store(self::productIds($in['related'] ?? [], 3)),
        ];
        $c['slug'] = self::slug($in, (string) $row['slug'], $c['title'], 110, $e);
        if (!isset($e['slug']) && $c['slug'] !== $row['slug']) {
            if (in_array($c['slug'], ['x-template', 'index', 'page'], true)) {
                $e['slug'] = 'slug_reserved';
            } elseif (db_val('SELECT id FROM posts WHERE section = ? AND slug = ? AND id <> ?', [$row['section'], $c['slug'], (int) $row['id']]) !== null) {
                $e['slug'] = 'slug_taken';
            }
        }
        // The editor edits the day; the time of day is kept. A post can't be dated in the future: nothing would publish it on that day.
        $day = field($in, 'date', 10);
        $c['published_at'] = $row['published_at'];
        if ($day !== '') {
            $ok = preg_match('~^([0-9]{4})-([0-9]{2})-([0-9]{2})$~D', $day, $m) === 1 && checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
            if (!$ok || $day < '2000-01-01') {
                $e['date'] = 'invalid_date';
            } elseif ($day > gmdate('Y-m-d')) {
                $e['date'] = 'future_date';
            } elseif (substr((string) $row['published_at'], 0, 10) !== $day) {
                $c['published_at'] = $day === gmdate('Y-m-d') ? now_utc() : $day . ' 09:00:00';
            }
        }
        return [$c, $e];
    }
}
