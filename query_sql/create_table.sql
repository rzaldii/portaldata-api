-- UMKM STORES
CREATE TABLE umkm_stores (
    id SERIAL PRIMARY KEY,
    store_url VARCHAR(500) NOT NULL UNIQUE,
    image_url TEXT,
    store_name VARCHAR(255) NOT NULL,
    rating NUMERIC(4,2) DEFAULT 0.0,
    sold_count BIGINT DEFAULT 0,
    marketplace VARCHAR(50) DEFAULT 'Tokopedia',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- UMKM PRODUCTS
CREATE TABLE umkm_products (
    id SERIAL PRIMARY KEY,
    product_url VARCHAR(500) NOT NULL UNIQUE,
    image_url TEXT,
    product_name VARCHAR(500) NOT NULL,
    price BIGINT DEFAULT 0,
    rating DECIMAL(4,2) DEFAULT 0.0,
    sold_count BIGINT DEFAULT 0,
    location VARCHAR(255),
    store_name VARCHAR(255),
    marketplace VARCHAR(50) DEFAULT 'Tokopedia',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- INDEXES 
CREATE INDEX idx_umkm_stores_name ON umkm_stores(store_name);
CREATE INDEX idx_umkm_stores_rating ON umkm_stores(rating);
CREATE INDEX idx_umkm_products_name ON umkm_products(product_name);
CREATE INDEX idx_umkm_products_store ON umkm_products(store_name);
CREATE INDEX idx_umkm_products_price ON umkm_products(price);
CREATE INDEX idx_umkm_products_rating ON umkm_products(rating);



-- DELETE
drop index idx_umkm_stores_name;
drop index idx_umkm_stores_rating;
drop index idx_umkm_products_name;
drop index idx_umkm_products_store;
drop index idx_umkm_products_price;
drop index idx_umkm_products_rating;
--
drop table umkm_stores;
drop table umkm_products;

truncate table umkm_products;
truncate table umkm_stores;