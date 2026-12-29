-- Smart Lost and Found - database schema.
-- The server runs this file on every start, so every statement must be safe to repeat.
-- You can also import it yourself (phpMyAdmin or: mysql -u root < database.sql).

CREATE DATABASE IF NOT EXISTS `smart_lost_found` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `smart_lost_found`;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL DEFAULT '',
  role ENUM('user','admin','superadmin') NOT NULL DEFAULT 'user',
  status ENUM('active','blocked') NOT NULL DEFAULT 'active',
  token_version INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
);

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lost_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  category_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  brand VARCHAR(60) NOT NULL DEFAULT '',
  color VARCHAR(60) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  location VARCHAR(190) NOT NULL,
  event_date DATE NOT NULL,
  image VARCHAR(100) NULL,
  secret_detail VARCHAR(500) NOT NULL DEFAULT '',
  status ENUM('pending','approved','rejected','returned') NOT NULL DEFAULT 'pending',
  admin_note VARCHAR(500) NOT NULL DEFAULT '',
  duplicate_of INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (duplicate_of) REFERENCES lost_items(id) ON DELETE SET NULL,
  INDEX idx_lost_status (status, created_at),
  INDEX idx_lost_category (category_id, status),
  INDEX idx_lost_date (event_date)
);

CREATE TABLE IF NOT EXISTS found_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  category_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  brand VARCHAR(60) NOT NULL DEFAULT '',
  color VARCHAR(60) NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  location VARCHAR(190) NOT NULL,
  event_date DATE NOT NULL,
  image VARCHAR(100) NULL,
  secret_detail VARCHAR(500) NOT NULL DEFAULT '',
  status ENUM('pending','approved','rejected','returned') NOT NULL DEFAULT 'pending',
  admin_note VARCHAR(500) NOT NULL DEFAULT '',
  duplicate_of INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (duplicate_of) REFERENCES found_items(id) ON DELETE SET NULL,
  INDEX idx_found_status (status, created_at),
  INDEX idx_found_category (category_id, status),
  INDEX idx_found_date (event_date)
);

CREATE TABLE IF NOT EXISTS matches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lost_id INT NOT NULL,
  found_id INT NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  level ENUM('High','Medium','Low') NOT NULL,
  details VARCHAR(500) NOT NULL,
  status ENUM('suggested','confirmed','dismissed') NOT NULL DEFAULT 'suggested',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_match (lost_id, found_id),
  FOREIGN KEY (lost_id) REFERENCES lost_items(id) ON DELETE CASCADE,
  FOREIGN KEY (found_id) REFERENCES found_items(id) ON DELETE CASCADE,
  INDEX idx_match_score (score)
);

CREATE TABLE IF NOT EXISTS claims (
  id INT AUTO_INCREMENT PRIMARY KEY,
  found_id INT NOT NULL,
  lost_id INT NULL,
  user_id INT NOT NULL,
  proof TEXT NOT NULL,
  proof_image VARCHAR(100) NULL,
  status ENUM('pending','approved','rejected','returned') NOT NULL DEFAULT 'pending',
  admin_note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (found_id) REFERENCES found_items(id) ON DELETE CASCADE,
  FOREIGN KEY (lost_id) REFERENCES lost_items(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_claim_status (status, created_at),
  INDEX idx_claim_user (user_id)
);

CREATE TABLE IF NOT EXISTS returned_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  claim_id INT NOT NULL UNIQUE,
  found_id INT NOT NULL UNIQUE,
  lost_id INT NULL,
  owner_id INT NOT NULL,
  handled_by INT NULL,
  note VARCHAR(500) NOT NULL DEFAULT '',
  returned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE,
  FOREIGN KEY (found_id) REFERENCES found_items(id) ON DELETE CASCADE,
  FOREIGN KEY (lost_id) REFERENCES lost_items(id) ON DELETE SET NULL,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  message VARCHAR(600) NOT NULL,
  link VARCHAR(190) NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read, created_at)
);

CREATE TABLE IF NOT EXISTS status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_type ENUM('lost','found') NOT NULL,
  item_id INT NOT NULL,
  status VARCHAR(30) NOT NULL,
  note VARCHAR(500) NOT NULL DEFAULT '',
  changed_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_history_item (item_type, item_id)
);
