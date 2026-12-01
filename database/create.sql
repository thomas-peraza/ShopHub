-- =========================================================
-- ShopHub Database
-- CS 4347 - Phase 3, Task C
-- File: create.sql
-- Purpose: Create all database tables
-- =========================================================

-- 1. CUSTOMER
CREATE TABLE CUSTOMER (
    CID INT PRIMARY KEY,
    Fname VARCHAR(50) NOT NULL,
    Lname VARCHAR(50) NOT NULL,
    Email VARCHAR(100) UNIQUE NOT NULL, -- Enforce the candidate key and FD: Email -> CID
    Address VARCHAR(255) NOT NULL
);

-- 2. CATEGORY
CREATE TABLE CATEGORY (
    CategoryID    INT           NOT NULL AUTO_INCREMENT,
    CategoryName  VARCHAR(100)  NOT NULL,

    CONSTRAINT pk_category      PRIMARY KEY (CategoryID),
    CONSTRAINT uq_category_name UNIQUE (CategoryName)
) ENGINE = InnoDB;

-- 3. STAFF
CREATE TABLE STAFF (
    SID             INT             NOT NULL AUTO_INCREMENT,
    Fname           VARCHAR(50)     NOT NULL,
    Lname           VARCHAR(50)     NOT NULL,
    Email           VARCHAR(255)    NOT NULL,
    PasswordHash    VARCHAR(255)    NOT NULL,
    Role            VARCHAR(50)     NOT NULL DEFAULT 'Staff',

    CONSTRAINT pk_staff PRIMARY KEY (SID),
    CONSTRAINT uq_staff_email UNIQUE (Email),
    CONSTRAINT chk_staff_role
        CHECK (Role IN ('Manager', 'Staff'))
) ENGINE = InnoDB;

-- 4. ORDER
CREATE TABLE ORDERS (
    OID          INT NOT NULL,
    CID          INT NOT NULL,
    OrderDate    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    OrderStatus  VARCHAR(30) NOT NULL DEFAULT 'Pending',

    CONSTRAINT pk_orders PRIMARY KEY (OID),

    CONSTRAINT fk_customer_order
        FOREIGN KEY (CID) REFERENCES CUSTOMER(CID)
        ON DELETE RESTRICT
) ENGINE = InnoDB;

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
CREATE TABLE PRODUCT_VARIANT (
    VID            INT          NOT NULL AUTO_INCREMENT,
    PID            INT          NOT NULL,
    Size           VARCHAR(20)  NOT NULL,
    Color          VARCHAR(50)  NOT NULL,
    StockQuantity  INT          NOT NULL DEFAULT 0,

    CONSTRAINT pk_product_variant PRIMARY KEY (VID),
    CONSTRAINT uq_product_variant UNIQUE (PID, Size, Color),
    CONSTRAINT chk_product_variant_stock CHECK (StockQuantity >= 0),
    CONSTRAINT fk_product_variant_product
        FOREIGN KEY (PID) REFERENCES PRODUCT (PID)
        ON DELETE CASCADE
) ENGINE = InnoDB;

-- 7. CONTAINS
CREATE TABLE CONTAINS (
    OID        INT            NOT NULL,
    VID        INT            NOT NULL,
    Quantity INT NOT NULL DEFAULT 1,    
    UnitPrice  DECIMAL(10,2)  NOT NULL,

    CONSTRAINT pk_contains PRIMARY KEY (OID, VID),
    CONSTRAINT chk_contains_quantity CHECK (Quantity > 0),
    CONSTRAINT chk_contains_unit_price CHECK (UnitPrice >= 0),
    CONSTRAINT fk_contains_order
        FOREIGN KEY (OID) REFERENCES ORDERS (OID)
        ON DELETE CASCADE,
    CONSTRAINT fk_contains_variant
        FOREIGN KEY (VID) REFERENCES PRODUCT_VARIANT (VID)
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- 8. INVENTORY_UPDATE 
CREATE TABLE INVENTORY_UPDATE (
    UpdateID        INT NOT NULL AUTO_INCREMENT,
    SID             INT NOT NULL,
    VID             INT NOT NULL,
    UpdateDateTime  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    QuantityChange  INT NOT NULL,

    CONSTRAINT pk_inventory_update PRIMARY KEY (UpdateID),

    CONSTRAINT fk_inventory_update_staff
        FOREIGN KEY (SID) REFERENCES STAFF(SID)
        ON DELETE RESTRICT,

    CONSTRAINT fk_inventory_update_variant
        FOREIGN KEY (VID) REFERENCES PRODUCT_VARIANT(VID)
        ON DELETE RESTRICT
) ENGINE = InnoDB;

-- 9. VIEW
CREATE OR REPLACE VIEW product_catalog AS
SELECT p.PID,
       p.ProductName,
       c.CategoryName,
       p.Price,
       p.Status,
       COUNT(v.VID)                      AS Variants,
       COALESCE(SUM(v.StockQuantity), 0) AS TotalStock
FROM PRODUCT p
JOIN CATEGORY c             ON c.CategoryID = p.CategoryID
LEFT JOIN PRODUCT_VARIANT v ON v.PID = p.PID
GROUP BY p.PID, p.ProductName, c.CategoryName, p.Price, p.Status;
