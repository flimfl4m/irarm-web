<?php
// Reads the news. "Published" means status = published, not in the Trash, and dated now or earlier.
declare(strict_types=1);

final class News
{
    public const SECTIONS = ['blog', 'latest-news'];
    private const PUBLISHED = "status = 'published' AND deleted_at IS NULL AND published_at <= UTC_TIMESTAMP()";
    private const LIST = 'id, section, slug, title, excerpt, cover_path_base, cover_ext, cover_widths, cover_width, cover_height, cover_alt, published_at, updated_at';

    public static function published(int $limit = 0, ?string $before = null): array
    {
        $args = $before !== null ? [$before] : [];
        return db_all('SELECT ' . self::LIST . ' FROM posts WHERE ' . self::PUBLISHED . ($before !== null ? ' AND published_at < ?' : '') . ' ORDER BY published_at DESC, id DESC' . ($limit > 0 ? ' LIMIT ' . $limit : ''), $args);
    }

    public static function find(string $section, string $slug): ?array
    {
        return db_one('SELECT * FROM posts WHERE section = ? AND slug = ? AND ' . self::PUBLISHED, [$section, $slug]);
    }

    public static function path(array $p): string
    {
        return '/' . $p['section'] . '/' . $p['slug'] . '/';
    }

    public static function date(?string $utc): string
    {
        $t = $utc === null ? false : strtotime($utc . ' UTC');
        return $t === false ? '' : gmdate('F j, Y', $t);
    }

    public static function cover(array $p): ?array
    {
        if (($p['cover_path_base'] ?? null) === null || $p['cover_path_base'] === '') {
            return null;
        }
        return ['path_base' => (string) $p['cover_path_base'], 'ext' => (string) $p['cover_ext'], 'widths' => array_map('intval', json_decode_array($p['cover_widths'])), 'width' => (int) $p['cover_width'], 'height' => (int) $p['cover_height'], 'alt' => (string) $p['cover_alt']];
    }

    public static function itemOut(array $p): array
    {
        return ['section' => (string) $p['section'], 'slug' => (string) $p['slug'], 'title' => (string) $p['title'], 'excerpt' => (string) $p['excerpt'], 'date' => self::date($p['published_at']), 'cover' => self::cover($p)];
    }

    /** [newer, older] neighbours in date order. */
    public static function neighbours(array $p): array
    {
        $args = [$p['published_at'], $p['published_at'], (int) $p['id']];
        return [
            db_one('SELECT ' . self::LIST . ' FROM posts WHERE ' . self::PUBLISHED . ' AND (published_at > ? OR (published_at = ? AND id > ?)) ORDER BY published_at, id LIMIT 1', $args),
            db_one('SELECT ' . self::LIST . ' FROM posts WHERE ' . self::PUBLISHED . ' AND (published_at < ? OR (published_at = ? AND id < ?)) ORDER BY published_at DESC, id DESC LIMIT 1', $args),
        ];
    }

    public static function description(array $p): string
    {
        return trim((string) ($p['meta_description'] ?? '')) ?: (string) $p['excerpt'];
    }

    public static function postOut(array $p): array
    {
        return ['section' => (string) $p['section'], 'slug' => (string) $p['slug'], 'title' => $p['title'] . ' | irARM', 'name' => (string) $p['title'], 'description' => self::description($p)];
    }
}
