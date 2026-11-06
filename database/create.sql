-- =========================================================
-- ShopHub Database
-- CS 4347 - Phase 3, Task C
-- File: create.sql
-- Purpose: Create all database tables
-- =========================================================

-- 1. CUSTOMER


-- 2. CATEGORY

CREATE TABLE CATEGORY (
    CategoryID    INT           NOT NULL AUTO_INCREMENT,
    CategoryName  VARCHAR(100)  NOT NULL,

    CONSTRAINT pk_category      PRIMARY KEY (CategoryID),
    CONSTRAINT uq_category_name UNIQUE (CategoryName)
) ENGINE = InnoDB;


-- 3. STAFF


-- 4. ORDER


-- 5. PRODUCT

CREATE TABLE PRODUCT (
    PID           INT            NOT NULL AUTO_INCREMENT,
    ProductName   VARCHAR(100)   NOT NULL,
    Description   VARCHAR(500)   NULL DEFAULT NULL,
    Price         DECIMAL(10,2)  NOT NULL,
    Status        VARCHAR(20)    NOT NULL DEFAULT 'Active',
    CategoryID    INT            NOT NULL,

    CONSTRAINT pk_product        PRIMARY KEY (PID),
    CONSTRAINT chk_product_price CHECK (Price >= 0),
    CONSTRAINT chk_product_status
        CHECK (Status IN ('Active', 'Inactive', 'Discontinued')),
    CONSTRAINT fk_product_category
        FOREIGN KEY (CategoryID) REFERENCES CATEGORY (CategoryID)
        ON DELETE RESTRICT
) ENGINE = InnoDB;


-- 6. PRODUCT_VARIANT


-- 7. CONTAINS 


-- 8. INVENTORY_UPDATE 