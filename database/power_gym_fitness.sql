-- Power Gym & Fitness membership database (MySQL 8+)
CREATE DATABASE IF NOT EXISTS power_gym_fitness CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE power_gym_fitness;

CREATE TABLE IF NOT EXISTS admins (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS membership_packages (
  id VARCHAR(40) PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  price INT UNSIGNED NOT NULL,
  duration_days SMALLINT UNSIGNED NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS members (
  id VARCHAR(32) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  gender ENUM('Laki-laki','Perempuan','Tidak disebutkan') NOT NULL DEFAULT 'Tidak disebutkan',
  package_id VARCHAR(40) NOT NULL,
  price INT UNSIGNED NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  registered_at DATE NOT NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_members_package FOREIGN KEY (package_id) REFERENCES membership_packages(id),
  INDEX idx_members_name (full_name),
  INDEX idx_members_registered (registered_at),
  INDEX idx_members_end_date (end_date)
);
CREATE TABLE IF NOT EXISTS admin_activity (
  id CHAR(36) PRIMARY KEY,
  action VARCHAR(40) NOT NULL,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO membership_packages (id,name,price,duration_days) VALUES
('monthly','Monthly Pass (Include Treadmill)',150000,30),
('daily-treadmill','Daily Pass (Include Treadmill)',25000,1),
('daily-no-treadmill','Daily Pass (Without Treadmill)',15000,1)
ON DUPLICATE KEY UPDATE price=VALUES(price), duration_days=VALUES(duration_days);

-- Seed member contoh; ID dibuat dengan format MGYYYYMMDD-NNN.
INSERT INTO members (id,full_name,gender,package_id,price,start_date,end_date,registered_at,notes) VALUES
('MG20261207-001','Aditya Pratama','Laki-laki','monthly',150000,'2026-12-06','2027-01-04','2026-12-06','Seed demo'),
('MG20261207-002','Nadia Putri','Perempuan','daily-treadmill',25000,'2026-12-07','2026-12-07','2026-12-07','Seed demo'),
('MG20261207-003','Rizky Ramadhan','Laki-laki','daily-no-treadmill',15000,'2026-12-05','2026-12-05','2026-12-05','Seed demo'),
('MG20261207-004','Salsa Maharani','Perempuan','monthly',150000,'2026-12-03','2027-01-01','2026-12-03','Seed demo'),
('MG20261207-005','Fajar Nugraha','Laki-laki','daily-treadmill',25000,'2026-11-29','2026-11-29','2026-11-29','Seed demo'),
('MG20261207-006','Dimas Saputra','Laki-laki','daily-no-treadmill',15000,'2026-11-25','2026-11-25','2026-11-25','Seed demo'),
('MG20261207-007','Aulia Rahma','Perempuan','monthly',150000,'2026-11-21','2026-12-20','2026-11-21','Seed demo'),
('MG20261207-008','Bima Arya','Laki-laki','daily-treadmill',25000,'2026-11-17','2026-11-17','2026-11-17','Seed demo'),
('MG20261207-009','Citra Lestari','Perempuan','daily-no-treadmill',15000,'2026-11-12','2026-11-12','2026-11-12','Seed demo'),
('MG20261207-010','Rafi Kurniawan','Laki-laki','monthly',150000,'2026-11-08','2026-12-07','2026-11-08','Seed demo'),
('MG20261207-011','Dewi Anggraini','Perempuan','daily-treadmill',25000,'2026-11-03','2026-11-03','2026-11-03','Seed demo'),
('MG20261207-012','Yoga Pratama','Laki-laki','daily-no-treadmill',15000,'2026-10-28','2026-10-28','2026-10-28','Seed demo'),
('MG20261207-013','Intan Permata','Perempuan','monthly',150000,'2026-10-20','2026-11-18','2026-10-20','Seed demo'),
('MG20261207-014','Arif Setiawan','Laki-laki','daily-treadmill',25000,'2026-10-07','2026-10-07','2026-10-07','Seed demo'),
('MG20261207-015','Nabila Zahra','Perempuan','daily-no-treadmill',15000,'2026-09-28','2026-09-28','2026-09-28','Seed demo'),
('MG20261207-016','Bagas Firmansyah','Laki-laki','monthly',150000,'2026-09-08','2026-10-07','2026-09-08','Seed demo'),
('MG20261207-017','Mira Oktaviani','Perempuan','daily-treadmill',25000,'2026-08-29','2026-08-29','2026-08-29','Seed demo'),
('MG20261207-018','Galih Wicaksono','Laki-laki','daily-no-treadmill',15000,'2026-08-09','2026-08-09','2026-08-09','Seed demo')
ON DUPLICATE KEY UPDATE full_name=VALUES(full_name);
