<?php
// The one renderer of database content (build plan 3.2). The publisher prints this HTML into the published files and the
// API returns the same HTML; React puts it in place as it is and adds behaviour by event delegation. Only classes of
// src/styles/published.css (and the shared component classes) appear here. Every value is escaped with e().
declare(strict_types=1);

final class Render
{
    public const NO_IMAGE = '<svg class="pub-noimage" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="34"/><path d="M50 6v22M50 72v22M6 50h22M72 50h22"/><circle class="dot" cx="50" cy="50" r="4"/></svg>';

    public static function n($v): string
    {
        return $v === null ? '' : rtrim(rtrim(number_format((float) $v, 2, '.', ''), '0'), '.');
    }

    private static function widest(array $i): string
    {
        return $i['path_base'] . '.' . max($i['widths'] ?: [0]) . '.' . $i['ext'];
    }

    public static function srcset(array $i): string
    {
        return implode(', ', array_map(static fn (int $w): string => $i['path_base'] . '.' . $w . '.' . $i['ext'] . ' ' . $w . 'w', $i['widths']));
    }

    public static function img(array $i, string $sizes, bool $eager = false): string
    {
        return '<img src="' . e(self::widest($i)) . '" srcset="' . e(self::srcset($i)) . '" sizes="' . e($sizes) . '" width="' . (int) $i['width'] . '" height="' . (int) $i['height'] . '" alt="' . e($i['alt'])
            . '"' . ($eager ? ' fetchpriority="high"' : ' loading="lazy"') . ' decoding="async">';
    }

    private static function isPhoto(array $i): bool
    {
        // Photographs and captures fill their frame; studio cut-outs sit inside their plate.
        return $i['surface'] === 'dark' && ($i['caption'] === 'Captured through the scope' || ($i['width'] === 800 && $i['height'] === 800));
    }

    private static function plate(array $p, string $sizes, bool $eager = false): string
    {
        $i = $p['images'][0] ?? null;
        $cls = $i === null ? 'dark' : $i['surface'] . (self::isPhoto($i) ? ' photo' : '');
        return '<div class="plate plate-' . $cls . '">' . ($i === null ? self::NO_IMAGE : self::img($i, $sizes, $eager)) . '</div>';
    }

    /** Up to $max telemetry chips made only from the product's own key figures. @return string[] */
    public static function chips(array $p, int $max = 6): array
    {
        $c = [];
        if ($p['sensor'] === '640' || $p['sensor'] === '320') {
            $c[] = ($p['sensor'] === '640' ? '640 × 480' : '320 × 240') . ' · 12 µm';
        }
        if ($p['lens_mm'] !== null) {
            $c[] = self::n($p['lens_mm']) . ' mm';
        }
        if ($p['fov_h'] !== null && $p['fov_v'] !== null) {
            $c[] = self::n($p['fov_h']) . '° × ' . self::n($p['fov_v']) . '°';
        }
        if ($p['optical_mag'] !== null && count($c) < $max) {
            $c[] = number_format((float) $p['optical_mag'], 1) . 'x';
        }
        if ($p['weight_g'] !== null && count($c) < $max) {
            $c[] = (int) $p['weight_g'] . ' g';
        }
        return array_slice($c, 0, $max);
    }

    private static function chipList(array $chips, string $cls): string
    {
        return $chips ? '<ul class="' . $cls . '">' . implode('', array_map(static fn (string $c): string => '<li>' . e($c) . '</li>', $chips)) . '</ul>' : '';
    }

    public static function card(array $p, string $h = 'h3'): string
    {
        return '<li class="pcard" data-line="' . e($p['line_slug']) . '" data-family="' . e($p['family']) . '"><a href="/product/' . e($p['slug']) . '/">' . self::plate($p, '(min-width: 1100px) 300px, (min-width: 640px) 44vw, 92vw')
            . '<span class="acq" aria-hidden="true"></span><' . $h . ' class="pcard-name">' . e($p['name']) . '</' . $h . '><p class="pcard-sum">' . e($p['summary']) . '</p>'
            . self::chipList(self::chips($p, 3), 'chips') . '<span class="more">View <span aria-hidden="true">→</span></span></a></li>';
    }

    private static function anchor(string $family): string
    {
        return Slug::make($family, 60);
    }

    /** A line's cards, grouped by family when it has more than one. */
    public static function cards(array $products): string
    {
        if (!$products) {
            return '<p class="pub-empty">No products in this line at the moment.</p>';
        }
        $groups = [];
        foreach ($products as $p) {
            $groups[(string) $p['family']][] = $p;
        }
        if (count($groups) < 2 || isset($groups[''])) {
            return '<ul class="pgrid">' . implode('', array_map([self::class, 'card'], $products)) . '</ul>';
        }
        $html = '';
        foreach ($groups as $family => $list) {
            $html .= '<section class="pgroup" id="' . e(self::anchor((string) $family)) . '" tabindex="-1"><h3 class="pgroup-h">' . e((string) $family) . '<span>' . count($list) . '</span></h3><ul class="pgrid">'
                . implode('', array_map(static fn (array $p): string => self::card($p, 'h4'), $list)) . '</ul></section>';
        }
        return $html;
    }

    /** Keeps a figure and its unit on one line; the same rule as src/lib/units.ts. */
    public static function units(string $s): string
    {
        $s = preg_replace('/(\d) (?=(?:µm|mm|nm|mrad|mK|Hz|dpt|grams|g|m|hours|h)(?![\p{L}\d]))/u', "$1\u{a0}", $s) ?? $s;
        return preg_replace('/(\d) × (?=\d)/u', "$1\u{a0}×\u{a0}", $s) ?? $s;
    }

    /** The comparison table, from the key figures. Columns nobody fills are left out. */
    public static function compare(array $products): string
    {
        $cols = [
            'Detector' => static fn ($p) => $p['sensor'] === '640' ? '640 × 480' : ($p['sensor'] === '320' ? '320 × 240' : ''),
            'Lens' => static fn ($p) => $p['lens_mm'] === null ? '' : self::n($p['lens_mm']) . ' mm',
            'Field of view' => static fn ($p) => $p['fov_h'] === null || $p['fov_v'] === null ? '' : self::n($p['fov_h']) . '° × ' . self::n($p['fov_v']) . '°',
            'Optical mag' => static fn ($p) => $p['optical_mag'] === null ? '' : number_format((float) $p['optical_mag'], 1) . 'x',
            'Weight' => static fn ($p) => $p['weight_g'] === null ? '' : (int) $p['weight_g'] . ' g',
        ];
        $cols = array_filter($cols, static fn ($f) => (bool) array_filter($products, static fn ($p) => $f($p) !== ''));
        if (count($products) < 2 || count($cols) < 2) { // one figure is no comparison
            return '';
        }
        $html = '<div class="pub-table" tabindex="0" role="region" aria-label="Comparison of models"><table><thead><tr><th scope="col">Model</th>';
        foreach (array_keys($cols) as $c) {
            $html .= '<th scope="col">' . e($c) . '</th>';
        }
        $html .= '</tr></thead><tbody>';
        foreach ($products as $p) {
            $html .= '<tr><th scope="row"><a href="/product/' . e($p['slug']) . '/">' . e($p['name']) . '</a></th>';
            foreach ($cols as $f) {
                $v = $f($p);
                $html .= '<td>' . ($v === '' ? '–' : e($v)) . '</td>';
            }
            $html .= '</tr>';
        }
        return $html . '</tbody></table></div>';
    }

    /** /products/: one section per line. */
    public static function catalogue(array $lines, array $products): string
    {
        $html = '';
        $pages = (array) (Publisher::build()['linePages'] ?? ['hawk-thermal-scope-line', 'mini-thermal-scope', 'night-vision-scope', 'components-oem']);
        foreach ($lines as $l) {
            $list = array_values(array_filter($products, static fn ($p) => (int) $p['category_id'] === (int) $l['id']));
            if (!$list) {
                continue;
            }
            $html .= '<section class="cat-line" data-line-section="' . e($l['slug']) . '" id="' . e($l['slug']) . '" tabindex="-1"><header class="cat-head"><h2>' . e($l['name']) . ' <span class="cat-n">' . count($list) . '</span></h2><div class="prose">'
                . Markdown::lite($l['intro_md']) . '</div>' . (in_array($l['slug'], $pages, true) ? '<a class="link" href="/' . e($l['slug']) . '/">Explore the line <span aria-hidden="true">→</span></a>' : '')
                . '</header><ul class="pgrid">' . implode('', array_map([self::class, 'card'], $list)) . '</ul></section>';
        }
        return $html;
    }

    public static function lineup(array $lineOut): string
    {
        return $lineOut['cardsHtml'] . ($lineOut['tableHtml'] !== '' ? '<h3 class="pub-h" id="compare">Compare the models</h3>' . $lineOut['tableHtml'] : '');
    }

    // ---------- product page ----------

    public static function hero(array $p, array $docs): string
    {
        $doc = $docs[0] ?? null;
        return '<nav class="crumbs" aria-label="Breadcrumb"><a href="/products/">Products</a><a href="/' . e($p['line_slug']) . '/">' . e($p['line_name']) . '</a></nav>'
            . '<div class="phero"><div class="phero-text"><h1 tabindex="-1">' . e($p['name']) . '</h1><p class="lead">' . e($p['summary']) . '</p>' . self::chipList(self::chips($p), 'chips chips-lg')
            . '<div class="actions"><a class="btn btn-dot" href="#request-pricing" data-pricing="' . e($p['slug']) . '">Request Pricing</a>'
            . ($doc !== null ? '<a class="btn btn-line" href="' . e($doc['file_path']) . '" download>Download Specification</a>' : '') . '</div></div>'
            . '<div class="phero-img">' . self::plate($p, '(min-width: 1024px) 560px, 92vw', true) . '<span class="acq acq-lg" aria-hidden="true"></span></div></div>';
    }

    public static function gallery(array $p): string
    {
        $list = $p['images'];
        if (count($list) < 2) {
            return '';
        }
        $html = '<section class="sec" aria-labelledby="gallery-h"><h2 id="gallery-h">Gallery</h2><ul class="gal">';
        foreach ($list as $k => $i) {
            $html .= '<li><a class="gal-a plate plate-' . $i['surface'] . (self::isPhoto($i) ? ' photo' : '') . '" href="' . e(self::widest($i)) . '" data-lightbox="' . $k . '" data-caption="' . e($i['caption']) . '" data-w="' . (int) $i['width'] . '" data-h="' . (int) $i['height'] . '" data-surface="' . $i['surface'] . '">'
                . self::img($i, '(min-width: 900px) 220px, 44vw') . '</a>' . ($i['caption'] !== '' ? '<span class="gal-c">' . e($i['caption']) . '</span>' : '') . '</li>';
        }
        return $html . '</ul></section>';
    }

    /** The still tier of a schematic (build plan 7.3): the exploded still, numbered marks, and the labels as a list. */
    public static function schematic(string $model, string $variant, array $labels, string $name): string
    {
        $m = Publisher::build()['schematics'][$model] ?? null;
        $still = $m['stills'][$variant] ?? null;
        if (!is_array($m) || !is_array($still)) {
            return '';
        }
        $x = $still['exploded'];
        $marks = '';
        $list = '';
        foreach ($m['parts'] as $k => $part) {
            $pos = $x['marks'][$part['key']] ?? [50, 50];
            $text = trim((string) ($labels[$part['key']] ?? '')) ?: $part['text'];
            $marks .= '<span class="sch-mark" data-part="' . e($part['key']) . '" style="left:' . self::n($pos[0]) . '%;top:' . self::n($pos[1]) . '%">' . ($k + 1) . '</span>';
            $list .= '<li data-part="' . e($part['key']) . '"><button type="button" class="sch-label"><span class="sch-n">' . ($k + 1) . '</span> <span class="sch-t">' . e($part['title']) . '</span> <span class="sch-d">' . e(self::units($text)) . '</span></button></li>';
        }
        $pic = static function (string $base, string $class, string $alt): string {
            $set = static fn (string $ext): string => e(implode(', ', array_map(static fn ($w) => $base . '.' . $w . '.' . $ext . ' ' . $w . 'w', [800, 1600])));
            return '<picture><source type="image/avif" srcset="' . $set('avif') . '" sizes="(min-width: 1024px) 900px, 100vw"><img class="' . $class . '" src="' . e($base . '.800.webp') . '" srcset="' . $set('webp') . '" sizes="(min-width: 1024px) 900px, 100vw" width="1600" height="1000" alt="' . e($alt) . '" loading="lazy" decoding="async"></picture>';
        };
        return '<figure class="sch" data-schematic="product" data-model="' . e($model) . '" data-variant="' . e($variant) . '"><div class="sch-stage"><div class="sch-gl"></div><div class="sch-box">' . $pic($x['base'], 'sch-still', 'Illustrative exploded view of the ' . $name) . $pic($still['assembled']['base'], 'sch-shut', '') . $marks . '</div><button type="button" class="btn btn-line sch-toggle" aria-pressed="true">Assemble</button></div><ol class="sch-labels">' . $list . '</ol><figcaption class="sch-cap"><span>Illustrative exploded view</span></figcaption></figure>';
    }

    private static function schematicSection(array $p): string
    {
        if (($p['schematic_model'] ?? '') === '' || $p['schematic_model'] === null) {
            return '';
        }
        $s = self::schematic((string) $p['schematic_model'], (string) $p['schematic_variant'], json_decode_array($p['schematic_labels']), (string) $p['name']);
        return $s === '' ? '' : '<section class="sec sec-sch" id="inside" aria-labelledby="inside-h"><h2 id="inside-h">Inside the ' . e($p['name']) . '</h2>' . $s . '</section>';
    }

    public static function specs(array $p): string
    {
        $html = '';
        foreach (json_decode_array($p['specs']) as $g) {
            if (!is_array($g)) {
                continue;
            }
            $title = (string) ($g['title'] ?? '');
            if (!empty($g['rows'])) {
                $rows = '';
                foreach ($g['rows'] as $r) {
                    if (trim((string) ($r[1] ?? '')) !== '') {
                        $rows .= '<tr><th scope="row">' . e((string) $r[0]) . '</th><td>' . e((string) $r[1]) . '</td></tr>';
                    }
                }
                $html .= $rows === '' ? '' : '<div class="spec"><h3>' . e($title) . '</h3><table>' . $rows . '</table></div>';
            } elseif (!empty($g['list'])) {
                $html .= '<div class="spec"><h3>' . e($title) . '</h3><ul class="spec-list">' . implode('', array_map(static fn ($v) => '<li>' . e((string) $v) . '</li>', $g['list'])) . '</ul></div>';
            }
        }
        foreach (json_decode_array($p['tables']) as $t) {
            if (!is_array($t) || empty($t['rows'])) {
                continue;
            }
            $html .= '<div class="spec spec-wide"><h3>' . e((string) ($t['title'] ?? '')) . '</h3><div class="pub-table" tabindex="0" role="region" aria-label="' . e((string) ($t['title'] ?? 'Table')) . '"><table><thead><tr>';
            foreach ((array) ($t['columns'] ?? []) as $c) {
                $html .= trim((string) $c) === '' ? '<td></td>' : '<th scope="col">' . e((string) $c) . '</th>';
            }
            $html .= '</tr></thead><tbody>';
            foreach ($t['rows'] as $r) {
                $html .= '<tr>';
                foreach (array_values((array) $r) as $k => $c) {
                    $html .= $k === 0 ? '<th scope="row">' . e((string) $c) . '</th>' : '<td>' . e((string) $c) . '</td>';
                }
                $html .= '</tr>';
            }
            $html .= '</tbody></table></div>' . (trim((string) ($t['note'] ?? '')) !== '' ? '<p class="spec-note">' . e((string) $t['note']) . '</p>' : '') . '</div>';
        }
        return $html === '' ? '' : '<section class="sec sheet" aria-labelledby="specs-h"><h2 id="specs-h">Specifications</h2><div class="specs">' . $html . '</div></section>';
    }

    /** Both field-of-view angles, drawn to scale. */
    public static function fov(array $p): string
    {
        $h = Catalog::num($p['fov_h']);
        $v = Catalog::num($p['fov_v']);
        if ($h === null || $v === null || $h <= 0 || $v <= 0 || $h > 120 || $v > 120) {
            return '';
        }
        $cone = static function (float $a, string $label): string {
            $r = 300.0;
            $half = deg2rad($a / 2);
            $x = self::n(20 + $r * cos($half));
            $y1 = self::n(110 - $r * sin($half));
            $y2 = self::n(110 + $r * sin($half));
            return '<figure class="fov"><svg viewBox="0 0 360 220" role="img" aria-label="' . e($label . ' field of view: ' . self::n($a) . '°') . '"><path class="fov-fill" d="M20 110L' . $x . ' ' . $y1 . 'A' . $r . ' ' . $r . ' 0 0 1 ' . $x . ' ' . $y2 . 'Z"/><path class="fov-line" pathLength="1" d="M' . $x . ' ' . $y1 . 'L20 110L' . $x . ' ' . $y2 . '"/><path class="fov-axis" d="M20 110H340"/><circle class="dot" cx="20" cy="110" r="4"/></svg><figcaption><span>' . e($label) . '</span> <b>' . self::n($a) . '°</b></figcaption></figure>';
        };
        return '<section class="sec" aria-labelledby="fov-h"><h2 id="fov-h">Field of view</h2><div class="fovs">' . $cone($h, 'Horizontal') . $cone($v, 'Vertical') . '</div></section>';
    }

    /** The rangefinder's beam, only when its specification gives the figures (LRF products). */
    public static function beam(array $p): string
    {
        $all = [];
        foreach (json_decode_array($p['specs']) as $g) {
            foreach ((array) ($g['rows'] ?? []) as $r) {
                $all[mb_strtolower((string) $r[0])] = (string) $r[1];
            }
        }
        $text = implode(' | ', $all);
        if (preg_match('~905 ?nm~', $text) !== 1 || preg_match('~5 ?m(?:eters)?[^0-9|]{1,12}([0-9]{3,5}) ?m~', $text, $m) !== 1) {
            return '';
        }
        return '<section class="sec" aria-labelledby="beam-h"><h2 id="beam-h">The beam</h2>' . self::beamSvg((int) $m[1]) . '</section>';
    }

    public static function beamSvg(int $max): string
    {
        $ticks = '';
        foreach (range(0, 10) as $k) {
            $x = 250 + $k * 70;
            $ticks .= '<path d="M' . $x . ' 222v' . ($k % 5 === 0 ? 14 : 8) . '"/>';
        }
        return '<figure class="beam" tabindex="0"><svg viewBox="0 0 1000 270" role="img" aria-label="' . e('A 905 nm beam widening at 3 mrad, with a ruler from 5 m to ' . $max . ' m') . '"><g class="beam-unit"><rect x="40" y="84" width="150" height="62" rx="12"/><rect x="18" y="94" width="26" height="42" rx="6"/><rect x="184" y="90" width="16" height="50" rx="4"/><path d="M62 146h106l14 20H48z"/></g>'
            . '<path class="beam-fill" d="M200 110L950 74V156L200 120Z"/><path class="beam-line" pathLength="1" d="M200 110L950 74"/><path class="beam-line" pathLength="1" d="M200 120L950 156"/><circle class="dot" cx="200" cy="115" r="4"/>'
            . '<g class="beam-rule"><path d="M250 222H950"/>' . $ticks . '</g><g class="beam-text"><text x="250" y="258">5 m</text><text x="950" y="258" text-anchor="end">' . $max . ' m</text><text x="40" y="64">17 mm aperture</text><text x="40" y="196">119 × 48 × 55 mm</text><text x="560" y="62" text-anchor="middle">905 nm · 3 mrad</text></g></svg><figcaption>Illustration, not to scale</figcaption></figure>';
    }

    public static function video(array $p): string
    {
        $u = (string) ($p['video_url'] ?? '');
        $src = self::videoEmbed($u);
        return $src === null ? '' : '<section class="sec" aria-labelledby="video-h"><h2 id="video-h">Video</h2><div class="video"><button type="button" class="btn btn-line" data-video="' . e($src) . '" data-title="' . e($p['name'] . ' video') . '">Play the video</button><p>Plays from ' . (strpos($src, 'vimeo') !== false ? 'Vimeo' : 'YouTube') . ' when you press play.</p></div></section>';
    }

    public static function videoEmbed(string $u): ?string
    {
        if (preg_match('~^https://(?:www\.)?(?:youtube\.com/(?:watch\?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})~', $u, $m) === 1) {
            return 'https://www.youtube-nocookie.com/embed/' . $m[1];
        }
        return preg_match('~^https://(?:www\.)?(?:player\.)?vimeo\.com/(?:video/)?([0-9]{6,12})~', $u, $m) === 1 ? 'https://player.vimeo.com/video/' . $m[1] . '?dnt=1' : null;
    }

    private static function downloads(array $docs): string
    {
        if (!$docs) {
            return '';
        }
        $html = '<section class="sec" id="downloads" aria-labelledby="dl-h"><h2 id="dl-h">Downloads</h2><ul class="dls">';
        foreach ($docs as $d) {
            $kb = (int) $d['file_bytes'];
            $html .= '<li><a href="' . e($d['file_path']) . '" download><span class="dl-t">' . e($d['title']) . '</span> <span class="dl-m">PDF' . ($kb > 0 ? ' · ' . ($kb >= 1048576 ? number_format($kb / 1048576, 1) . ' MB' : (int) round($kb / 1024) . ' KB') : '') . '</span></a></li>';
        }
        return $html . '</ul></section>';
    }

    public static function details(array $p, array $docs, array $related): string
    {
        $desc = Markdown::lite($p['description_md'], 3);
        return self::schematicSection($p) . self::gallery($p)
            . ($desc === '' ? '' : '<section class="sec sec-desc" aria-labelledby="desc-h"><h2 id="desc-h">Description</h2><div class="prose">' . $desc . '</div></section>')
            . self::specs($p) . self::fov($p) . self::beam($p) . self::video($p) . self::downloads($docs)
            . ($related ? '<section class="sec" aria-labelledby="rel-h"><h2 id="rel-h">Related products</h2><ul class="pgrid pgrid-4">' . implode('', array_map([self::class, 'card'], $related)) . '</ul></section>' : '');
    }

    // ---------- news ----------

    public static function postCard(array $p, bool $first = false): string
    {
        $c = News::cover($p);
        return '<li class="ncard"><article><a class="frame" href="' . e(News::path($p)) . '" tabindex="-1" aria-hidden="true">' . ($c ? self::img(['alt' => ''] + $c, '(min-width: 1100px) 400px, (min-width: 700px) 46vw, 92vw', $first) : self::NO_IMAGE) . '</a><p class="ncard-d">' . e(News::date($p['published_at'])) . '</p><h2><a href="' . e(News::path($p)) . '">' . e($p['title']) . '</a></h2><p>' . e($p['excerpt']) . '</p><a class="more" href="' . e(News::path($p)) . '" aria-label="' . e('Read More: ' . $p['title']) . '">Read More »</a></article></li>';
    }

    public static function postList(array $posts): string
    {
        if (!$posts) {
            return '<p class="pub-empty">No articles at the moment.</p>';
        }
        $html = '<ul class="ngrid" data-news-list>';
        foreach ($posts as $k => $p) {
            $html .= self::postCard($p, $k === 0);
        }
        return $html . '</ul>' . (count($posts) > 12 ? '<p class="nmore"><button type="button" class="btn btn-line" data-news-more>Load more</button></p>' : '');
    }

    public static function post(array $p): string
    {
        $c = News::cover($p);
        [$newer, $older] = News::neighbours($p);
        $related = Catalog::byIds(json_decode_array($p['related_products']));
        $nav = ($older ? '<a class="pn pn-prev" href="' . e(News::path($older)) . '"><span>Previous</span> ' . e($older['title']) . '</a>' : '') . ($newer ? '<a class="pn pn-next" href="' . e(News::path($newer)) . '"><span>Next</span> ' . e($newer['title']) . '</a>' : '');
        return '<header class="post-head"><nav class="crumbs" aria-label="Breadcrumb"><a href="/latest-news/">Latest News</a></nav><h1 tabindex="-1">' . e($p['title']) . '</h1><p class="post-date"><time datetime="' . e(substr((string) $p['published_at'], 0, 10)) . '">' . e(News::date($p['published_at'])) . '</time></p></header>'
            . ($c ? '<div class="frame post-cover">' . self::img($c, '(min-width: 1100px) 1040px, 94vw', true) . '<span class="heat" aria-hidden="true"></span></div>' : '')
            . '<div class="prose post-body">' . Markdown::news($p['body_md']) . '</div>'
            . ($related ? '<section class="sec" aria-labelledby="rel-h"><h2 id="rel-h">Products in this article</h2><ul class="pgrid pgrid-4">' . implode('', array_map([self::class, 'card'], $related)) . '</ul></section>' : '')
            . ($nav !== '' ? '<nav class="pns" aria-label="More articles">' . $nav . '</nav>' : '');
    }
}
