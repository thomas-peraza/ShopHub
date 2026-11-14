-- =========================================================
-- ShopHub Database
-- CS 4347 - Phase 3, Task C
-- File: load.sql
-- Purpose: Load sample CSV data into database tables
-- =========================================================

-- 1. CUSTOMER
LOAD DATA LOCAL INFILE '/workspace/database/data/customer.csv'
    INTO TABLE CUSTOMER
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (CID, Fname, Lname, Email, @address)
    SET Address = TRIM(TRAILING '\r' FROM @address);

-- 2. CATEGORY
LOAD DATA LOCAL INFILE '/workspace/database/data/category.csv'
    INTO TABLE CATEGORY
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (CategoryID, @category_name)
    SET CategoryName = TRIM(TRAILING '\r' FROM @category_name);

-- 3. STAFF
LOAD DATA LOCAL INFILE '/workspace/database/data/staff.csv'
    INTO TABLE STAFF
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (SID, Fname, Lname, Email, PasswordHash, @staff_role)
    SET Role = TRIM(TRAILING '\r' FROM @staff_role);

-- 4. ORDER
LOAD DATA LOCAL INFILE '/workspace/database/data/orders.csv'
    INTO TABLE ORDERS
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (OID, CID, OrderDate, @order_status)
    SET OrderStatus = TRIM(TRAILING '\r' FROM @order_status);

-- 5. PRODUCT
LOAD DATA LOCAL INFILE '/workspace/database/data/product.csv'
    INTO TABLE PRODUCT
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (PID, ProductName, Description, Price, Status, @category_id)
    SET CategoryID = TRIM(TRAILING '\r' FROM @category_id);

-- 6. PRODUCT_VARIANT
LOAD DATA LOCAL INFILE '/workspace/database/data/product_variant.csv'
    INTO TABLE PRODUCT_VARIANT
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (VID, PID, Size, Color, @stock_quantity)
    SET StockQuantity = TRIM(TRAILING '\r' FROM @stock_quantity);

-- 7. CONTAINS
LOAD DATA LOCAL INFILE '/workspace/database/data/contains.csv'
    INTO TABLE CONTAINS
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (OID, VID, Quantity, @unit_price)
    SET UnitPrice = TRIM(TRAILING '\r' FROM @unit_price);

-- 8. INVENTORY_UPDATE
LOAD DATA LOCAL INFILE '/workspace/database/data/inventory_update.csv'
    INTO TABLE INVENTORY_UPDATE
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (UpdateID, SID, VID, @update_datetime, @quantity_change)
    SET UpdateDateTime = @update_datetime,
        QuantityChange = TRIM(TRAILING '\r' FROM @quantity_change);