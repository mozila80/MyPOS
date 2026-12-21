CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sku VARCHAR(60) NOT NULL DEFAULT '',
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'Umum',
  price DECIMAL(12, 2) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_products_category (category),
  UNIQUE KEY uq_products_sku (sku)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(60) NOT NULL,
  name VARCHAR(120) NOT NULL,
  role ENUM('admin', 'kasir') NOT NULL DEFAULT 'kasir',
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sales (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  invoice_no VARCHAR(30) NOT NULL,
  subtotal DECIMAL(12, 2) NOT NULL,
  discount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  payment_fee_type ENUM('none', 'percent', 'fixed') NOT NULL DEFAULT 'none',
  payment_fee_value DECIMAL(12, 2) NOT NULL DEFAULT 0,
  payment_fee DECIMAL(12, 2) NOT NULL DEFAULT 0,
  total DECIMAL(12, 2) NOT NULL,
  paid DECIMAL(12, 2) NOT NULL,
  change_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(60) NOT NULL DEFAULT 'Tunai',
  cashier_name VARCHAR(120) NOT NULL DEFAULT '',
  cashier_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sales_invoice_no (invoice_no),
  KEY idx_sales_created_at (created_at),
  KEY idx_sales_cashier_id (cashier_id),
  CONSTRAINT fk_sales_cashier FOREIGN KEY (cashier_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(60) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
  id TINYINT UNSIGNED NOT NULL,
  site_name VARCHAR(120) NOT NULL DEFAULT 'MyPOS',
  site_description VARCHAR(255) NOT NULL DEFAULT 'Sistem point of sale sederhana dengan Next.js dan MySQL.',
  address VARCHAR(255) NOT NULL DEFAULT '',
  phone VARCHAR(40) NOT NULL DEFAULT '',
  npwp VARCHAR(40) NOT NULL DEFAULT '',
  favicon LONGBLOB NULL,
  favicon_type VARCHAR(100) NULL,
  icon LONGBLOB NULL,
  icon_type VARCHAR(100) NULL,
  tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 0,
  receipt_header VARCHAR(200) NOT NULL DEFAULT '',
  receipt_footer VARCHAR(200) NOT NULL DEFAULT 'Terima kasih sudah berbelanja!',
  receipt_show_name TINYINT(1) NOT NULL DEFAULT 1,
  receipt_show_description TINYINT(1) NOT NULL DEFAULT 0,
  receipt_show_address TINYINT(1) NOT NULL DEFAULT 1,
  receipt_show_phone TINYINT(1) NOT NULL DEFAULT 1,
  receipt_show_npwp TINYINT(1) NOT NULL DEFAULT 1,
  receipt_show_header TINYINT(1) NOT NULL DEFAULT 1,
  receipt_show_footer TINYINT(1) NOT NULL DEFAULT 1,
  receipt_show_logo TINYINT(1) NOT NULL DEFAULT 1,
  receipt_order VARCHAR(140) NOT NULL DEFAULT 'name,logo,description,address,phone,npwp,header,footer',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_methods (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(60) NOT NULL,
  fee_type ENUM('none', 'percent', 'fixed') NOT NULL DEFAULT 'none',
  fee_value DECIMAL(12, 2) NOT NULL DEFAULT 0,
  is_cash TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payment_methods_code (code),
  UNIQUE KEY uq_payment_methods_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- User contoh: admin / admin123 dan kasir / kasir123.
INSERT IGNORE INTO users (username, name, role, password_hash) VALUES
  ('admin', 'Abdel Kareem', 'admin', 'scrypt$9105af52848fb8ea48ce722ac7707385$72d262b29f7d6ff5ad6265af71914db7a3fb6354d23d60f433470d99c9e19455de0cd7d66b56281ec0ed0366b49983f2fae12cc2506a9ff50124c3af7edfd0c3'),
  ('kasir', 'Witz James', 'kasir', 'scrypt$6119117fddc044914721cc38c41f2006$89a32c0f7edaf6dc7cec9a1711781401acfbb8bd35e0aaf6fd16b4bc973e428f4d772c783d2f55ab858b07b98ca3aa031e07f2281cbc26ade1d344caaf207623');

CREATE TABLE IF NOT EXISTS display_state (
  id TINYINT UNSIGNED NOT NULL,
  payload LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sale_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NULL,
  product_name VARCHAR(120) NOT NULL,
  price DECIMAL(12, 2) NOT NULL,
  qty INT NOT NULL,
  line_total DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_sale_items_sale_id (sale_id),
  KEY idx_sale_items_product_id (product_id),
  CONSTRAINT fk_sale_items_sale FOREIGN KEY (sale_id) REFERENCES sales (id) ON DELETE CASCADE,
  CONSTRAINT fk_sale_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Data awal: pengaturan toko, produk contoh, dan kategori.
INSERT IGNORE INTO settings (id, site_name, site_description, tax_rate)
VALUES (1, 'MyPOS', 'Sistem point of sale sederhana dengan Next.js dan MySQL.', 11);

INSERT IGNORE INTO payment_methods
  (code, name, fee_type, fee_value, is_cash, is_active, sort_order) VALUES
  ('cash', 'Tunai', 'none', 0, 1, 1, 1),
  ('qris', 'QRIS', 'none', 0, 0, 1, 2),
  ('debit', 'Kartu Debit', 'none', 0, 0, 1, 3);

INSERT IGNORE INTO products (sku, name, category, price, stock) VALUES
  ('KOP-001', 'Kopi Susu Gula Aren', 'Minuman', 18000.00, 40),
  ('KOP-002', 'Americano', 'Minuman', 15000.00, 35),
  ('KOP-003', 'Matcha Latte', 'Minuman', 22000.00, 25),
  ('KOP-004', 'Es Teh Manis', 'Minuman', 8000.00, 50),
  ('KOP-005', 'Air Mineral 600ml', 'Minuman', 5000.00, 60),
  ('KOP-006', 'Cappuccino', 'Minuman', 20000.00, 30),
  ('KOP-007', 'Thai Tea', 'Minuman', 17000.00, 40),
  ('KOP-008', 'Lemon Tea', 'Minuman', 13000.00, 45),
  ('KOP-009', 'Es Kopi Susu', 'Minuman', 16000.00, 35),
  ('MKN-001', 'Nasi Goreng Spesial', 'Makanan', 25000.00, 20),
  ('MKN-002', 'Roti Bakar Cokelat', 'Makanan', 15000.00, 24),
  ('MKN-003', 'Croissant Butter', 'Makanan', 20000.00, 18),
  ('MKN-004', 'Mie Goreng Spesial', 'Makanan', 23000.00, 22),
  ('MKN-005', 'Ayam Geprek', 'Makanan', 27000.00, 16),
  ('MKN-006', 'Kentang Goreng', 'Makanan', 18000.00, 28),
  ('MKN-007', 'Donat Gula', 'Makanan', 12000.00, 30),
  ('SNK-001', 'Keripik Kentang', 'Snack', 12000.00, 30),
  ('SNK-002', 'Cokelat Bar', 'Snack', 10000.00, 45),
  ('SNK-003', 'Biskuit Cokelat', 'Snack', 9000.00, 50),
  ('SNK-004', 'Kacang Atom', 'Snack', 11000.00, 40),
  ('SNK-005', 'Permen Mint', 'Snack', 6000.00, 60),
  ('KOP-010', 'Kopi Hitam', 'Minuman', 12000.00, 50),
  ('KOP-011', 'Kopi Latte', 'Minuman', 21000.00, 30),
  ('KOP-012', 'Mocha Latte', 'Minuman', 24000.00, 25),
  ('KOP-013', 'Es Jeruk', 'Minuman', 11000.00, 40),
  ('KOP-014', 'Jus Alpukat', 'Minuman', 18000.00, 20),
  ('KOP-015', 'Jus Mangga', 'Minuman', 17000.00, 20),
  ('KOP-016', 'Teh Tarik', 'Minuman', 16000.00, 35),
  ('KOP-017', 'Susu Cokelat', 'Minuman', 15000.00, 30),
  ('KOP-018', 'Susu Vanilla', 'Minuman', 15000.00, 30),
  ('MKN-008', 'Nasi Uduk', 'Makanan', 20000.00, 20),
  ('MKN-009', 'Nasi Ayam Bakar', 'Makanan', 28000.00, 15),
  ('MKN-010', 'Sate Ayam', 'Makanan', 25000.00, 18),
  ('MKN-011', 'Bakso Sapi', 'Makanan', 22000.00, 24),
  ('MKN-012', 'Mie Ayam', 'Makanan', 20000.00, 22),
  ('MKN-013', 'Sandwich Telur', 'Makanan', 16000.00, 18),
  ('MKN-014', 'Burger Keju', 'Makanan', 24000.00, 16),
  ('MKN-015', 'Pizza Mini', 'Makanan', 26000.00, 12),
  ('MKN-016', 'Pancake Madu', 'Makanan', 19000.00, 15),
  ('MKN-017', 'Pisang Goreng', 'Makanan', 13000.00, 25),
  ('SNK-006', 'Keripik Singkong', 'Snack', 10000.00, 40),
  ('SNK-007', 'Tahu Isi', 'Snack', 8000.00, 35),
  ('SNK-008', 'Risoles Mayo', 'Snack', 14000.00, 24),
  ('SNK-009', 'Brownies Potong', 'Snack', 15000.00, 30),
  ('SNK-010', 'Cheese Cake Slice', 'Snack', 22000.00, 12),
  ('SNK-011', 'Cookies Cokelat', 'Snack', 12000.00, 30),
  ('SNK-012', 'Jagung Bakar', 'Snack', 11000.00, 25),
  ('SNK-013', 'Roti Sobek', 'Snack', 14000.00, 20);

INSERT IGNORE INTO categories (name) VALUES ('Umum'), ('Minuman'), ('Makanan'), ('Snack');
