-- =========================================================
-- ShopHub Database
-- CS 4347 - Phase 3, Task C
-- File: create.sql
-- Purpose: Create all database tables
-- =========================================================

-- 1. CUSTOMER


-- 2. CATEGORY


-- 3. STAFF
CREATE TABLE STAFF (
    SID             INT             NOT NULL AUTO_INCREMENT,
    Fname           VARCHAR(255)    NOT NULL,
    Lname           VARCHAR(255)    NOT NULL,
    Email           VARCHAR(255)    NOT NULL,
    PasswordHash    VARCHAR(255)    NOT NULL,
    Role            VARCHAR(50)     NOT NULL,

    CONSTRAINT pk_staff PRIMARY KEY (SID),
    CONSTRAINT uq_staff_email UNIQUE (Email),
    CONSTRAINT chk_staff_role
        CHECK (Role IN ('Manager', 'Staff'))
) ENGINE = InnoDB;

-- 4. ORDER


-- 5. PRODUCT


-- 6. PRODUCT_VARIANT


-- 7. CONTAINS 


-- 8. INVENTORY_UPDATE 