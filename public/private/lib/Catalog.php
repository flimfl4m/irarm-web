<?php
// Reads the catalogue. "Published" always means status = published and not in the Trash, in a visible line.
declare(strict_types=1);

final class Catalog
{
    /** Slugs that can never be a product: the one the build renders the template with, and build.json's list. */
    public static function reserved(string $slug): bool
    {
        $more = Publisher::build()['reserved'] ?? [];
        return $slug === 'x-template' || $slug === 'index' || (is_array($more) && in_array($slug, $more, true));
    }

    public static function lines(bool $all = false): array
    {
        return db_all('SELECT * FROM categories' . ($all ? '' : ' WHERE is_visible = 1') . ' ORDER BY sort_order, id');
    }

    private const PUBLISHED = "p.status = 'published' AND p.deleted_at IS NULL AND c.is_visible = 1";

    /** Every published product (with its line and images), in order; optionally one line's. */
    public static function published(?int $lineId = null): array
    {
        $rows = db_all(
            'SELECT p.*, c.slug AS line_slug, c.name AS line_name FROM products p JOIN categories c ON c.id = p.category_id WHERE ' . self::PUBLISHED
            . ($lineId !== null ? ' AND c.id = ' . $lineId : '') . ' ORDER BY c.sort_order, c.id, p.sort_order, p.id'
        );
        return self::withImages($rows);
    }

    public static function publishedRowBySlug(string $slug): ?array
    {
        return db_one('SELECT p.*, c.slug AS line_slug, c.name AS line_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.slug = ? AND ' . self::PUBLISHED, [$slug]);
    }

    /** @param array[] $rows products; adds 'images' to each */
    public static function withImages(array $rows): array
    {
        if (!$rows) {
            return [];
        }
        $ids = array_map(static fn ($r) => (int) $r['id'], $rows);
        $by = [];
        foreach (db_all('SELECT * FROM product_images WHERE product_id IN (' . implode(',', $ids) . ') ORDER BY is_primary DESC, sort_order, id') as $i) {
            $by[(int) $i['product_id']][] = self::imageOut($i);
        }
        foreach ($rows as &$r) {
            $r['images'] = $by[(int) $r['id']] ?? [];
        }
        return $rows;
    }

    public static function imageOut(array $i): array
    {
        return [
            'id' => (int) $i['id'], 'path_base' => (string) $i['path_base'], 'ext' => (string) $i['ext'], 'widths' => array_map('intval', json_decode_array($i['widths'])),
            'width' => (int) $i['width'], 'height' => (int) $i['height'], 'alt' => (string) $i['alt'], 'caption' => (string) $i['caption'],
            'surface' => $i['surface'] === 'paper' ? 'paper' : 'dark', 'is_primary' => (int) $i['is_primary'] === 1, 'origin' => (string) $i['origin'],
        ];
    }

    /** Up to four related products; with none chosen, the next ones in the same line. */
    public static function related(array $p): array
    {
        $rows = db_all(
            'SELECT p.*, c.slug AS line_slug, c.name AS line_name FROM product_related r JOIN products p ON p.id = r.related_id JOIN categories c ON c.id = p.category_id
             WHERE r.product_id = ? AND ' . self::PUBLISHED . ' ORDER BY r.sort_order LIMIT 4',
            [(int) $p['id']]
        );
        return self::withImages($rows);
    }

    /** Published products by id, in the order given. */
    public static function byIds(array $ids): array
    {
        $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
        if (!$ids) {
            return [];
        }
        $rows = db_all('SELECT p.*, c.slug AS line_slug, c.name AS line_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id IN (' . implode(',', $ids) . ') AND ' . self::PUBLISHED);
        usort($rows, static fn ($a, $b) => array_search((int) $a['id'], $ids, true) <=> array_search((int) $b['id'], $ids, true));
        return self::withImages($rows);
    }

    public static function num($v): ?float
    {
        return $v === null || $v === '' ? null : (float) $v;
    }

    /** The key figures of one product, for the selector and the comparison table. */
    public static function figures(array $p): array
    {
        return [
            'slug' => (string) $p['slug'], 'name' => (string) $p['name'], 'family' => (string) $p['family'], 'sensor' => $p['sensor'],
            'lens' => self::num($p['lens_mm']), 'fovH' => self::num($p['fov_h']), 'fovV' => self::num($p['fov_v']), 'mag' => self::num($p['optical_mag']),
            'weight' => $p['weight_g'] === null ? null : (int) $p['weight_g'], 'size' => $p['size_text'], 'variant' => $p['schematic_variant'],
        ];
    }

    public static function counts(): array
    {
        $out = [];
        foreach (self::lines() as $l) {
            $out[(string) $l['slug']] = 0;
        }
        foreach (db_all('SELECT c.slug, COUNT(*) AS n FROM products p JOIN categories c ON c.id = p.category_id WHERE ' . self::PUBLISHED . ' GROUP BY c.slug') as $r) {
            $out[(string) $r['slug']] = (int) $r['n'];
        }
        return $out;
    }

    /** One line as catalog.php answers it. */
    public static function lineOut(array $line, ?array $products = null): array
    {
        $products ??= self::published((int) $line['id']);
        return [
            'slug' => (string) $line['slug'], 'name' => (string) $line['name'], 'introHtml' => Markdown::lite($line['intro_md']), 'count' => count($products),
            'cardsHtml' => Render::cards($products), 'tableHtml' => Render::compare($products), 'matrix' => array_map([self::class, 'figures'], $products),
        ];
    }

    /** One product as product.php answers it (and, without the HTML, as its page embeds it). */
    public static function productOut(array $p): array
    {
        return [
            'slug' => (string) $p['slug'], 'name' => (string) $p['name'], 'line' => ['slug' => (string) $p['line_slug'], 'name' => (string) $p['line_name']],
            'title' => self::seoTitle($p), 'description' => (string) $p['summary'], 'figures' => self::figures($p),
            'images' => $p['images'], 'schematic' => self::schematic($p),
        ];
    }

    public static function seoTitle(array $p): string
    {
        return trim((string) ($p['seo_title'] ?? '')) ?: 'irARM ' . $p['name'] . ' | ' . $p['line_name'];
    }

    public static function schematic(array $p): ?array
    {
        $m = (string) ($p['schematic_model'] ?? '');
        return $m === '' ? null : ['model' => $m, 'variant' => (string) $p['schematic_variant'], 'labels' => (object) json_decode_array($p['schematic_labels'])];
    }
}
