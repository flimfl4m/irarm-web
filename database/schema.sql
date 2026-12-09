-- irARM: the whole schema, for an empty database (MySQL 5.7 / MariaDB 10.4). Always equal to "after every migration".
CREATE TABLE categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, slug VARCHAR(81) NOT NULL, name VARCHAR(120) NOT NULL, intro_md TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0, is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE admin_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, email VARCHAR(190) NOT NULL, name VARCHAR(100) NOT NULL, password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'editor', must_change_password TINYINT(1) NOT NULL DEFAULT 0, disabled_at DATETIME NULL, last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_admin_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, slug VARCHAR(81) NOT NULL, category_id INT UNSIGNED NOT NULL, family VARCHAR(60) NOT NULL DEFAULT '',
  status VARCHAR(10) NOT NULL DEFAULT 'draft', name VARCHAR(160) NOT NULL, sku VARCHAR(60) NULL, summary VARCHAR(400) NOT NULL DEFAULT '', seo_title VARCHAR(190) NULL,
  description_md MEDIUMTEXT NULL, specs MEDIUMTEXT NULL, `tables` MEDIUMTEXT NULL,
  sensor VARCHAR(10) NULL, lens_mm DECIMAL(5,1) NULL, fov_h DECIMAL(5,2) NULL, fov_v DECIMAL(5,2) NULL, optical_mag DECIMAL(4,1) NULL, weight_g INT UNSIGNED NULL, size_text VARCHAR(80) NULL,
  schematic_model VARCHAR(20) NULL, schematic_variant VARCHAR(10) NULL, schematic_labels TEXT NULL, video_url VARCHAR(255) NULL,
  sort_order INT NOT NULL DEFAULT 0, revision INT UNSIGNED NOT NULL DEFAULT 1, published_at DATETIME NULL, deleted_at DATETIME NULL, created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_products_slug (slug), KEY ix_products_list (category_id, status, deleted_at, sort_order),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE product_images (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, product_id INT UNSIGNED NOT NULL, path_base VARCHAR(190) NOT NULL, ext VARCHAR(5) NOT NULL DEFAULT 'webp', widths VARCHAR(60) NOT NULL DEFAULT '[]',
  width INT UNSIGNED NOT NULL DEFAULT 0, height INT UNSIGNED NOT NULL DEFAULT 0, alt VARCHAR(255) NOT NULL DEFAULT '', caption VARCHAR(255) NOT NULL DEFAULT '', surface VARCHAR(10) NOT NULL DEFAULT 'dark',
  sort_order INT NOT NULL DEFAULT 0, is_primary TINYINT(1) NOT NULL DEFAULT 0, origin VARCHAR(10) NOT NULL DEFAULT 'upload',
  PRIMARY KEY (id), KEY ix_product_images (product_id, sort_order), CONSTRAINT fk_images_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE product_documents (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, product_id INT UNSIGNED NOT NULL, title VARCHAR(160) NOT NULL, kind VARCHAR(20) NOT NULL DEFAULT 'specification', file_path VARCHAR(190) NOT NULL, file_bytes INT UNSIGNED NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0, origin VARCHAR(10) NOT NULL DEFAULT 'upload',
  PRIMARY KEY (id), KEY ix_product_documents (product_id, sort_order), CONSTRAINT fk_documents_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE product_related (
  product_id INT UNSIGNED NOT NULL, related_id INT UNSIGNED NOT NULL, sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, related_id), KEY ix_related (related_id),
  CONSTRAINT fk_related_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_related_related FOREIGN KEY (related_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE posts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, section VARCHAR(20) NOT NULL DEFAULT 'blog', slug VARCHAR(120) NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'draft', title VARCHAR(255) NOT NULL, excerpt VARCHAR(500) NOT NULL DEFAULT '', body_md MEDIUMTEXT NULL,
  cover_path_base VARCHAR(190) NULL, cover_ext VARCHAR(5) NULL, cover_widths VARCHAR(60) NULL, cover_width INT UNSIGNED NULL, cover_height INT UNSIGNED NULL, cover_alt VARCHAR(255) NOT NULL DEFAULT '',
  meta_description VARCHAR(320) NULL, related_products VARCHAR(60) NULL, published_at DATETIME NULL, revision INT UNSIGNED NOT NULL DEFAULT 1, deleted_at DATETIME NULL, created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_posts_slug (section, slug), KEY ix_posts_list (status, deleted_at, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE slug_redirects (
  kind VARCHAR(10) NOT NULL, old_slug VARCHAR(120) NOT NULL, target_id INT UNSIGNED NOT NULL, PRIMARY KEY (kind, old_slug), KEY ix_redirect_target (kind, target_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE enquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, form VARCHAR(20) NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'new', name VARCHAR(100) NOT NULL, email VARCHAR(190) NOT NULL, phone VARCHAR(40) NULL, subject VARCHAR(150) NULL,
  product_id INT UNSIGNED NULL, product_name VARCHAR(160) NULL, serial VARCHAR(60) NULL, position VARCHAR(80) NULL, message TEXT NULL, extra TEXT NULL, page_path VARCHAR(255) NULL, ip_hash CHAR(64) NULL, user_agent VARCHAR(255) NULL,
  mail_sent TINYINT(1) NOT NULL DEFAULT 0, admin_note TEXT NULL, handled_by INT UNSIGNED NULL, handled_at DATETIME NULL, created_at DATETIME NOT NULL,
  PRIMARY KEY (id), KEY ix_enquiries_list (status, created_at), KEY ix_enquiries_form (form, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE enquiry_files (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, enquiry_id INT UNSIGNED NOT NULL, stored_name VARCHAR(60) NOT NULL, original_name VARCHAR(190) NOT NULL, mime VARCHAR(100) NOT NULL, bytes INT UNSIGNED NOT NULL, created_at DATETIME NOT NULL,
  PRIMARY KEY (id), KEY ix_enquiry_files (enquiry_id), CONSTRAINT fk_files_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE newsletter_subscribers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, email VARCHAR(190) NOT NULL, name VARCHAR(100) NULL, status VARCHAR(15) NOT NULL DEFAULT 'subscribed', token_hash CHAR(64) NOT NULL, consent_at DATETIME NOT NULL, ip_hash CHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_subscribers_email (email), KEY ix_subscribers_token (token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE admin_sessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, user_id INT UNSIGNED NOT NULL, token_hash CHAR(64) NOT NULL, csrf_token CHAR(64) NOT NULL, ip_hash CHAR(64) NULL, user_agent VARCHAR(255) NULL, created_at DATETIME NOT NULL, last_seen_at DATETIME NOT NULL, expires_at DATETIME NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY uq_sessions_token (token_hash), CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES admin_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE password_resets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, user_id INT UNSIGNED NOT NULL, token_hash CHAR(64) NOT NULL, expires_at DATETIME NOT NULL, used_at DATETIME NULL, created_at DATETIME NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY uq_resets_token (token_hash), CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES admin_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE settings (name VARCHAR(60) NOT NULL, value TEXT NULL, PRIMARY KEY (name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE rate_limits (bucket CHAR(64) NOT NULL, hits INT UNSIGNED NOT NULL DEFAULT 0, expires_at INT UNSIGNED NOT NULL, PRIMARY KEY (bucket), KEY ix_rate_limits_expires (expires_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE audit_log (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT, user_id INT UNSIGNED NULL, action VARCHAR(40) NOT NULL, entity VARCHAR(30) NULL, entity_id INT UNSIGNED NULL, detail TEXT NULL, ip_hash CHAR(64) NULL, created_at DATETIME NOT NULL,
  PRIMARY KEY (id), KEY ix_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
