-- =========================================================
-- ShopHub Database
-- CS 4347 - Phase 3, Task C
-- File: load.sql
-- Purpose: Load sample CSV data into database tables
-- =========================================================

-- 1. CUSTOMER


-- 2. CATEGORY


-- 3. STAFF
LOAD DATA LOCAL INFILE '/workspace/database/data/staff.csv'
    INTO TABLE STAFF
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (SID, Fname, Lname, Email, PasswordHash, @staff_role)
    SET Role = TRIM(TRAILING '\r' FROM @staff_role);

-- 4. ORDER


-- 5. PRODUCT


-- 6. PRODUCT_VARIANT


-- 7. CONTAINS


-- 8. INVENTORY_UPDATE