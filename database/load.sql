-- =========================================================
-- ShopHub Database
-- CS 4347 - Phase 3, Task C
-- File: load.sql
-- Purpose: Load sample CSV data into database tables
-- =========================================================

-- 1. CUSTOMER


-- 2. CATEGORY

LOAD DATA LOCAL INFILE '/workspace/database/data/category.csv'
    INTO TABLE CATEGORY
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (CategoryID, @category_name)
    SET CategoryName = TRIM(TRAILING '\r' FROM @category_name);


-- 3. STAFF


-- 4. ORDER


-- 5. PRODUCT

LOAD DATA LOCAL INFILE '/workspace/database/data/product.csv'
    INTO TABLE PRODUCT
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (PID, ProductName, Description, Price, Status, @category_id)
    SET CategoryID = TRIM(TRAILING '\r' FROM @category_id);


-- 6. PRODUCT_VARIANT


-- 7. CONTAINS


-- 8. INVENTORY_UPDATE