-- ShopHub - load.sql

-- CATEGORY and PRODUCT

LOAD DATA LOCAL INFILE '/workspace/database/data/category.csv'
    INTO TABLE CATEGORY
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (CategoryID, @category_name)
    SET CategoryName = TRIM(TRAILING '\r' FROM @category_name);

LOAD DATA LOCAL INFILE '/workspace/database/data/product.csv'
    INTO TABLE PRODUCT
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    LINES TERMINATED BY '\n'
    IGNORE 1 ROWS
    (PID, ProductName, Description, Price, Status, @category_id)
    SET CategoryID = TRIM(TRAILING '\r' FROM @category_id);
