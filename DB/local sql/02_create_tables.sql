-- ============================================================
-- Q-STOCKS ENTERPRISE SHOWROOM & SERVICE BILLING SYSTEM
-- Full Idempotent PostgreSQL Schema (Safe for Fresh & Existing DB)
-- ============================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 2. INFRASTRUCTURE, STATES & CITIES
-- ============================================================

CREATE TABLE IF NOT EXISTS tbl_general_settings (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_name         VARCHAR(100) DEFAULT 'Q-Stocks Showroom & Service ERP',
    currency_symbol   VARCHAR(5) DEFAULT '₹',
    enable_otp        BOOLEAN DEFAULT TRUE,
    low_stock_limit   NUMERIC(10,3) DEFAULT 5.000,
    decimal_places    INTEGER DEFAULT 2,
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS gst_states (
    state_code VARCHAR(2) PRIMARY KEY,
    state_name VARCHAR(100) NOT NULL UNIQUE,
    is_ut      BOOLEAN DEFAULT FALSE
);

INSERT INTO gst_states (state_code, state_name, is_ut) VALUES
('01', 'Jammu & Kashmir', TRUE),
('02', 'Himachal Pradesh', FALSE),
('03', 'Punjab', FALSE),
('04', 'Chandigarh', TRUE),
('05', 'Uttarakhand', FALSE),
('06', 'Haryana', FALSE),
('07', 'Delhi', TRUE),
('08', 'Rajasthan', FALSE),
('09', 'Uttar Pradesh', FALSE),
('10', 'Bihar', FALSE),
('11', 'Sikkim', FALSE),
('12', 'Arunachal Pradesh', FALSE),
('13', 'Nagaland', FALSE),
('14', 'Manipur', FALSE),
('15', 'Mizoram', FALSE),
('16', 'Tripura', FALSE),
('17', 'Meghalaya', FALSE),
('18', 'Assam', FALSE),
('19', 'West Bengal', FALSE),
('20', 'Jharkhand', FALSE),
('21', 'Odisha', FALSE),
('22', 'Chhattisgarh', FALSE),
('23', 'Madhya Pradesh', FALSE),
('24', 'Gujarat', FALSE),
('26', 'Dadra & Nagar Haveli and Daman & Diu', TRUE),
('27', 'Maharashtra', FALSE),
('29', 'Karnataka', FALSE),
('30', 'Goa', FALSE),
('31', 'Lakshadweep', TRUE),
('32', 'Kerala', FALSE),
('33', 'Tamil Nadu', FALSE),
('34', 'Puducherry', TRUE),
('35', 'Andaman & Nicobar Islands', TRUE),
('36', 'Telangana', FALSE),
('37', 'Andhra Pradesh', FALSE),
('38', 'Ladakh', TRUE),
('97', 'Other Territory', TRUE)
ON CONFLICT (state_code) DO NOTHING;

CREATE TABLE IF NOT EXISTS cities (
    id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name      VARCHAR(150) NOT NULL,
    state     VARCHAR(150) DEFAULT 'Tamil Nadu',
    latitude  DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_active BOOLEAN DEFAULT TRUE
);

-- ============================================================
-- 3. IDENTITY, ROLES, OTP & USER SETTINGS
-- ============================================================

CREATE TABLE IF NOT EXISTS roles (
    id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username            VARCHAR(100) NOT NULL,
    email               VARCHAR(150) UNIQUE NOT NULL,
    phoneno             VARCHAR(15),
    password_hash       TEXT,
    acccode             VARCHAR(50),
    bio                 TEXT,
    address             VARCHAR,
    city                VARCHAR,
    image_url           TEXT,
    retry_cnt_lmt       INTEGER DEFAULT 5,
    retrycnt_updated_on TIMESTAMP DEFAULT NULL,
    is_active           BOOLEAN DEFAULT TRUE,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS tbl_user_settings (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    themes     VARCHAR(20) DEFAULT 'light',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_log (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    userid      INTEGER REFERENCES users(id) ON DELETE CASCADE,
    emailid     VARCHAR(150),
    phoneno     VARCHAR(15),
    otp         VARCHAR(6) NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    verified_at TIMESTAMP DEFAULT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at  TIMESTAMP NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '10 minutes')
);

CREATE TABLE IF NOT EXISTS user_fcm_tokens (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fcm_token  TEXT NOT NULL,
    device_id  VARCHAR(255),
    platform   VARCHAR(20) DEFAULT 'android',
    is_active  BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, fcm_token)
);

-- ============================================================
-- 4. SHOPS, PAYMENT MODES & BILLING SETTINGS
-- ============================================================

CREATE TABLE IF NOT EXISTS payment_modes (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(50) NOT NULL UNIQUE,
    is_active  BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shops (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    legal_name     VARCHAR(150),
    location       TEXT NOT NULL,
    city_id        INTEGER REFERENCES cities(id),
    contact_phone  VARCHAR(20),
    description    TEXT,
    image_url      TEXT,
    gstin          VARCHAR(15),
    state_code     VARCHAR(2) DEFAULT '33' REFERENCES gst_states(state_code),
    pincode        VARCHAR(10),
    fssai_no       VARCHAR(20),
    upi_id         VARCHAR(100),
    bank_name      VARCHAR(100),
    bank_acc_no    VARCHAR(30),
    bank_ifsc      VARCHAR(15),
    invoice_prefix VARCHAR(10) DEFAULT 'QS',
    is_active      BOOLEAN DEFAULT TRUE,
    created_by     INTEGER REFERENCES users(id),
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shop_user_mapping (
    id        INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shop_id   INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS tbl_billing_settings (
    id                       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id                  INTEGER REFERENCES shops(id) ON DELETE CASCADE,
    -- GST & Compliance
    enable_gst               BOOLEAN DEFAULT TRUE,
    gst_reg_type             VARCHAR(20) DEFAULT 'REGULAR',
    composition_rate         NUMERIC(5,2) DEFAULT 1.00,
    turnover_above_5cr       BOOLEAN DEFAULT FALSE,
    default_tax_inclusive    BOOLEAN DEFAULT TRUE,
    enable_einvoicing        BOOLEAN DEFAULT FALSE,
    eway_bill_threshold      NUMERIC(12,2) DEFAULT 50000.00,
    -- Invoice & Print
    invoice_prefix           VARCHAR(10) DEFAULT 'QS',
    reset_fy_yearly          BOOLEAN DEFAULT TRUE,
    print_format             VARCHAR(20) DEFAULT 'THERMAL_80',
    show_hsn_on_bill         BOOLEAN DEFAULT TRUE,
    show_tax_breakup         BOOLEAN DEFAULT TRUE,
    show_fssai_on_bill       BOOLEAN DEFAULT TRUE,
    show_upi_qr_on_bill      BOOLEAN DEFAULT TRUE,
    show_bank_details        BOOLEAN DEFAULT FALSE,
    enable_round_off         BOOLEAN DEFAULT TRUE,
    invoice_terms            TEXT DEFAULT 'Goods once sold will not be taken back. Subject to local jurisdiction.',
    -- POS & Stock Behavior
    allow_negative_stock     BOOLEAN DEFAULT FALSE,
    allow_item_discount      BOOLEAN DEFAULT TRUE,
    allow_bill_discount      BOOLEAN DEFAULT TRUE,
    enable_weighing_scale    BOOLEAN DEFAULT FALSE,
    auto_whatsapp_share      BOOLEAN DEFAULT FALSE,
    -- Showroom & Services
    enable_service_module    BOOLEAN DEFAULT TRUE,
    enable_serial_tracking   BOOLEAN DEFAULT TRUE,
    enable_quotations        BOOLEAN DEFAULT TRUE,
    enable_exchange_module   BOOLEAN DEFAULT TRUE,
    enable_emi_tracking      BOOLEAN DEFAULT TRUE,
    enable_loyalty_points    BOOLEAN DEFAULT FALSE,
    loyalty_earn_per_100     NUMERIC(6,2) DEFAULT 1.00,
    loyalty_point_value      NUMERIC(6,2) DEFAULT 1.00,
    enable_shift_closing     BOOLEAN DEFAULT TRUE,
    auto_create_install_job  BOOLEAN DEFAULT TRUE,
    max_cashier_discount_pct NUMERIC(5,2) DEFAULT 5.00,
    require_mgr_pin_cancel   BOOLEAN DEFAULT TRUE,
    require_mgr_pin_price_chg BOOLEAN DEFAULT FALSE,
    enable_salesperson_track BOOLEAN DEFAULT TRUE,
    updated_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(shop_id)
);

-- ============================================================
-- 5. CATEGORIES, BRANDS, MODELS, PRODUCTS & STOCKS
-- ============================================================

CREATE TABLE IF NOT EXISTS categories (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(50) UNIQUE NOT NULL,
    image_url  TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS brands (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    logo_url   TEXT,
    is_active  BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_models (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    brand_id   INTEGER REFERENCES brands(id) ON DELETE CASCADE,
    name       VARCHAR(100) NOT NULL,
    is_active  BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(brand_id, name)
);

CREATE TABLE IF NOT EXISTS products (
    id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_id           INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    brand_id              INTEGER REFERENCES brands(id) ON DELETE SET NULL,
    model_id              INTEGER REFERENCES product_models(id) ON DELETE SET NULL,
    item_type             VARCHAR(15) DEFAULT 'GOODS' CHECK (item_type IN ('GOODS', 'SERVICE', 'AMC_PLAN')),
    name                  VARCHAR(150) NOT NULL,
    model_no              VARCHAR(100),
    sku                   VARCHAR(50),
    barcode               VARCHAR(50),
    uom                   VARCHAR(10) DEFAULT 'PCS',
    hsn_code              VARCHAR(10) DEFAULT '',
    sac_code              VARCHAR(10) DEFAULT '998714',
    gst_rate              NUMERIC(5,2) DEFAULT 18.00 CHECK (gst_rate IN (0, 5, 18, 40)),
    cess_rate             NUMERIC(5,2) DEFAULT 0.00,
    is_tax_inclusive      BOOLEAN DEFAULT TRUE,
    is_prepackaged        BOOLEAN DEFAULT FALSE,
    base_price            NUMERIC(12,2) NOT NULL,
    purchase_price        NUMERIC(12,2) DEFAULT 0.00,
    track_serial          BOOLEAN DEFAULT FALSE,
    requires_installation BOOLEAN DEFAULT FALSE,
    warranty_months       INTEGER DEFAULT 12,
    amc_duration_months   INTEGER DEFAULT 12,
    amc_visits_included   INTEGER DEFAULT 4,
    commission_percent    NUMERIC(5,2) DEFAULT 0.00,
    image_url             TEXT,
    is_active             BOOLEAN DEFAULT TRUE,
    created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stocks (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id       INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    current_qty   NUMERIC(10,3) DEFAULT 0.000,
    min_stock_lvl NUMERIC(10,3) DEFAULT 5.000,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(shop_id, product_id)
);

CREATE TABLE IF NOT EXISTS stock_logs (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stock_id   INTEGER REFERENCES stocks(id),
    change_qty NUMERIC(10,3) NOT NULL,
    log_type   VARCHAR(20),
    remarks    TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daily_rates (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id        INTEGER REFERENCES shops(id),
    product_id     INTEGER REFERENCES products(id),
    today_rate     NUMERIC(12,2) NOT NULL,
    effective_date DATE DEFAULT CURRENT_DATE,
    UNIQUE(shop_id, product_id, effective_date)
);

-- ============================================================
-- 6. CUSTOMERS, SUPPLIERS, PURCHASES & EXPENSES
-- ============================================================

CREATE TABLE IF NOT EXISTS customers (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    phone           VARCHAR(15) UNIQUE,
    email           VARCHAR(150),
    address         TEXT,
    pincode         VARCHAR(10),
    customer_type   VARCHAR(10) DEFAULT 'B2C',
    gstin           VARCHAR(15),
    state_code      VARCHAR(2) DEFAULT '33' REFERENCES gst_states(state_code),
    opening_balance NUMERIC(12,2) DEFAULT 0.00,
    current_balance NUMERIC(12,2) DEFAULT 0.00,
    credit_limit    NUMERIC(12,2) DEFAULT 0.00,
    loyalty_points  NUMERIC(10,2) DEFAULT 0.00,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suppliers (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    phone           VARCHAR(15),
    address         TEXT,
    gstin           VARCHAR(15),
    state_code      VARCHAR(2) DEFAULT '33' REFERENCES gst_states(state_code),
    current_balance NUMERIC(12,2) DEFAULT 0.00,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchases (
    id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id           INTEGER REFERENCES suppliers(id),
    shop_id               INTEGER REFERENCES shops(id),
    supplier_invoice_no   VARCHAR(50),
    supplier_invoice_date DATE DEFAULT CURRENT_DATE,
    total_qty             NUMERIC(10,3) NOT NULL DEFAULT 0.000,
    unit_price            NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    taxable_amount        NUMERIC(12,2) DEFAULT 0.00,
    cgst_amount           NUMERIC(12,2) DEFAULT 0.00,
    sgst_amount           NUMERIC(12,2) DEFAULT 0.00,
    igst_amount           NUMERIC(12,2) DEFAULT 0.00,
    total_amount          NUMERIC(12,2) NOT NULL,
    paid_amount           NUMERIC(12,2) DEFAULT 0.00,
    is_itc_eligible       BOOLEAN DEFAULT TRUE,
    status                VARCHAR(20) DEFAULT 'RECEIVED',
    bill_image            TEXT,
    created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_items (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_id   INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    product_id    INTEGER NOT NULL REFERENCES products(id),
    hsn_code      VARCHAR(10),
    qty           NUMERIC(10,3) NOT NULL,
    unit_price    NUMERIC(12,2) NOT NULL,
    gst_rate      NUMERIC(5,2) DEFAULT 0.00,
    taxable_value NUMERIC(12,2) NOT NULL,
    cgst_amount   NUMERIC(10,2) DEFAULT 0.00,
    sgst_amount   NUMERIC(10,2) DEFAULT 0.00,
    igst_amount   NUMERIC(10,2) DEFAULT 0.00,
    total_amount  NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS expense_categories (
    id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS expenses (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id      INTEGER REFERENCES shops(id),
    category_id  INTEGER REFERENCES expense_categories(id),
    amount       NUMERIC(12,2) NOT NULL,
    expense_date DATE DEFAULT CURRENT_DATE,
    remarks      TEXT,
    created_by   INTEGER REFERENCES users(id)
);

-- ============================================================
-- 7. CASHIER SHIFTS & SEQUENTIAL INVOICE COUNTER (RULE 46)
-- ============================================================

CREATE TABLE IF NOT EXISTS cashier_shifts (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id       INTEGER NOT NULL REFERENCES shops(id),
    user_id       INTEGER NOT NULL REFERENCES users(id),
    opened_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    closed_at     TIMESTAMP,
    opening_cash  NUMERIC(12,2) DEFAULT 0.00,
    expected_cash NUMERIC(12,2) DEFAULT 0.00,
    actual_cash   NUMERIC(12,2),
    cash_variance NUMERIC(12,2),
    total_upi     NUMERIC(12,2) DEFAULT 0.00,
    total_card    NUMERIC(12,2) DEFAULT 0.00,
    total_credit  NUMERIC(12,2) DEFAULT 0.00,
    status        VARCHAR(15) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
    closing_notes TEXT
);

CREATE TABLE IF NOT EXISTS invoice_sequences (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id        INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    financial_year VARCHAR(10) NOT NULL,
    doc_type       VARCHAR(20) NOT NULL,
    last_number    INTEGER DEFAULT 0,
    UNIQUE(shop_id, financial_year, doc_type)
);

-- ============================================================
-- 8. ORDERS, SERIALS, ORDER ITEMS, PAYMENTS & LEDGER
-- ============================================================

CREATE TABLE IF NOT EXISTS orders (
    id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_ref             VARCHAR(20) UNIQUE,
    invoice_no            VARCHAR(16) UNIQUE,
    financial_year        VARCHAR(10),
    shop_id               INTEGER REFERENCES shops(id),
    customer_id           INTEGER REFERENCES customers(id),
    user_id               INTEGER REFERENCES users(id),
    salesperson_id        INTEGER REFERENCES users(id),
    approved_by           INTEGER REFERENCES users(id),
    shift_id              INTEGER REFERENCES cashier_shifts(id) ON DELETE SET NULL,
    paymode_id            INTEGER REFERENCES payment_modes(id),
    invoice_type          VARCHAR(20) DEFAULT 'TAX_INVOICE',
    supply_type           VARCHAR(10) DEFAULT 'B2C',
    place_of_supply_code  VARCHAR(2) DEFAULT '33' REFERENCES gst_states(state_code),
    is_interstate         BOOLEAN DEFAULT FALSE,
    is_reverse_charge     BOOLEAN DEFAULT FALSE,
    sub_total             NUMERIC(12,2) DEFAULT 0.00,
    discount_amount       NUMERIC(12,2) DEFAULT 0.00,
    cgst_amount           NUMERIC(12,2) DEFAULT 0.00,
    sgst_amount           NUMERIC(12,2) DEFAULT 0.00,
    igst_amount           NUMERIC(12,2) DEFAULT 0.00,
    cess_amount           NUMERIC(12,2) DEFAULT 0.00,
    round_off             NUMERIC(6,2) DEFAULT 0.00,
    total_amount          NUMERIC(12,2) NOT NULL,
    exchange_credit_amt   NUMERIC(12,2) DEFAULT 0.00,
    finance_amount        NUMERIC(12,2) DEFAULT 0.00,
    loyalty_points_earned NUMERIC(10,2) DEFAULT 0.00,
    loyalty_points_used   NUMERIC(10,2) DEFAULT 0.00,
    loyalty_discount_amt  NUMERIC(10,2) DEFAULT 0.00,
    coupon_code           VARCHAR(30),
    coupon_discount_amt   NUMERIC(10,2) DEFAULT 0.00,
    paid_amount           NUMERIC(12,2) DEFAULT 0.00,
    balance_due           NUMERIC(12,2) DEFAULT 0.00,
    source_quotation_id   INTEGER,
    source_job_card_id    INTEGER,
    status                VARCHAR(20) DEFAULT 'COMPLETED',
    cancel_reason         TEXT,
    cancelled_at          TIMESTAMP,
    eway_bill_no          VARCHAR(20),
    irn                   VARCHAR(64),
    ack_no                VARCHAR(30),
    ack_date              TIMESTAMP,
    signed_qr_code        TEXT,
    notes                 TEXT,
    created_at            TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- MUST come BEFORE order_items (for serial_id FK)
CREATE TABLE IF NOT EXISTS product_serials (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id          INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    shop_id             INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    serial_no           VARCHAR(100) NOT NULL,
    imei_2              VARCHAR(100),
    batch_no            VARCHAR(50),
    purchase_id         INTEGER REFERENCES purchases(id) ON DELETE SET NULL,
    order_id            INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    customer_id         INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    status              VARCHAR(20) DEFAULT 'IN_STOCK' CHECK (status IN ('IN_STOCK', 'RESERVED', 'SOLD', 'IN_TRANSIT', 'RETURNED', 'DEFECTIVE')),
    warranty_start_date DATE,
    warranty_end_date   DATE,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(product_id, serial_no)
);

CREATE TABLE IF NOT EXISTS order_items (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id         INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    product_id       INTEGER REFERENCES products(id),
    item_type        VARCHAR(15) DEFAULT 'GOODS',
    hsn_code         VARCHAR(10) DEFAULT '',
    sac_code         VARCHAR(10) DEFAULT '',
    uom              VARCHAR(10) DEFAULT 'PCS',
    weight           NUMERIC(10,3) NOT NULL,
    rate             NUMERIC(12,2) NOT NULL,
    sub_total        NUMERIC(12,2) NOT NULL,
    is_tax_inclusive BOOLEAN DEFAULT TRUE,
    discount_percent NUMERIC(5,2) DEFAULT 0.00,
    discount_amount  NUMERIC(10,2) DEFAULT 0.00,
    taxable_value    NUMERIC(12,2) DEFAULT 0.00,
    gst_rate         NUMERIC(5,2) DEFAULT 0.00,
    cgst_rate        NUMERIC(5,2) DEFAULT 0.00,
    cgst_amount      NUMERIC(10,2) DEFAULT 0.00,
    sgst_rate        NUMERIC(5,2) DEFAULT 0.00,
    sgst_amount      NUMERIC(10,2) DEFAULT 0.00,
    igst_rate        NUMERIC(5,2) DEFAULT 0.00,
    igst_amount      NUMERIC(10,2) DEFAULT 0.00,
    cess_amount      NUMERIC(10,2) DEFAULT 0.00,
    line_total       NUMERIC(12,2) DEFAULT 0.00,
    serial_id        INTEGER REFERENCES product_serials(id),
    serial_no        VARCHAR(100),
    warranty_months  INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS order_payments (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    paymode_id   INTEGER NOT NULL REFERENCES payment_modes(id),
    amount       NUMERIC(12,2) NOT NULL,
    reference_no VARCHAR(100),
    paid_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_exchange_items (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    shop_id          INTEGER NOT NULL REFERENCES shops(id),
    item_description VARCHAR(150) NOT NULL,
    serial_or_imei   VARCHAR(100),
    condition_grade  VARCHAR(20) DEFAULT 'GOOD',
    assessed_value   NUMERIC(12,2) NOT NULL,
    evaluated_by     INTEGER REFERENCES users(id),
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_finance_details (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id          INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    financer_name     VARCHAR(100) NOT NULL,
    loan_account_no   VARCHAR(50),
    do_number         VARCHAR(50),
    down_payment      NUMERIC(12,2) DEFAULT 0.00,
    loan_amount       NUMERIC(12,2) NOT NULL,
    tenure_months     INTEGER DEFAULT 6,
    processing_fee    NUMERIC(10,2) DEFAULT 0.00,
    settlement_status VARCHAR(20) DEFAULT 'PENDING' CHECK (settlement_status IN ('PENDING', 'SETTLED', 'REJECTED')),
    settled_at        TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customer_ledger (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id      INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    shop_id          INTEGER NOT NULL REFERENCES shops(id),
    order_id         INTEGER REFERENCES orders(id),
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    weight           NUMERIC(10,3),
    rate             NUMERIC(12,2),
    debit_amount     NUMERIC(12,2) DEFAULT 0.00,
    credit_amount    NUMERIC(12,2) DEFAULT 0.00,
    running_balance  NUMERIC(12,2) NOT NULL,
    paymode_id       INTEGER REFERENCES payment_modes(id),
    remarks          TEXT
);

-- ============================================================
-- 9. QUOTATIONS, CREDIT/DEBIT NOTES, COUPONS & LOYALTY
-- ============================================================

CREATE TABLE IF NOT EXISTS quotations (
    id                 INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quote_no           VARCHAR(20) UNIQUE NOT NULL,
    doc_type           VARCHAR(20) DEFAULT 'QUOTATION' CHECK (doc_type IN ('QUOTATION', 'ESTIMATE', 'PROFORMA', 'SALES_ORDER')),
    shop_id            INTEGER NOT NULL REFERENCES shops(id),
    customer_id        INTEGER REFERENCES customers(id),
    salesperson_id     INTEGER REFERENCES users(id),
    valid_until        DATE,
    sub_total          NUMERIC(12,2) DEFAULT 0.00,
    discount_amount    NUMERIC(12,2) DEFAULT 0.00,
    tax_amount         NUMERIC(12,2) DEFAULT 0.00,
    total_amount       NUMERIC(12,2) NOT NULL,
    advance_paid       NUMERIC(12,2) DEFAULT 0.00,
    status             VARCHAR(20) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'APPROVED', 'CONVERTED', 'EXPIRED', 'CANCELLED')),
    converted_order_id INTEGER REFERENCES orders(id),
    notes              TEXT,
    created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quotation_items (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quotation_id    INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
    product_id      INTEGER NOT NULL REFERENCES products(id),
    item_type       VARCHAR(15) DEFAULT 'GOODS',
    hsn_sac_code    VARCHAR(10),
    qty             NUMERIC(10,3) NOT NULL,
    rate            NUMERIC(12,2) NOT NULL,
    discount_amount NUMERIC(10,2) DEFAULT 0.00,
    gst_rate        NUMERIC(5,2) DEFAULT 0.00,
    taxable_value   NUMERIC(12,2) NOT NULL,
    tax_amount      NUMERIC(10,2) DEFAULT 0.00,
    line_total      NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_debit_notes (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    note_no           VARCHAR(16) UNIQUE NOT NULL,
    note_type         VARCHAR(15) NOT NULL CHECK (note_type IN ('CREDIT_NOTE', 'DEBIT_NOTE')),
    original_order_id INTEGER REFERENCES orders(id),
    shop_id           INTEGER NOT NULL REFERENCES shops(id),
    customer_id       INTEGER NOT NULL REFERENCES customers(id),
    reason            TEXT NOT NULL,
    sub_total         NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    cgst_amount       NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    sgst_amount       NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    igst_amount       NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_amount      NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_restocked      BOOLEAN DEFAULT TRUE,
    created_by        INTEGER REFERENCES users(id),
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS credit_debit_note_items (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    note_id       INTEGER NOT NULL REFERENCES credit_debit_notes(id) ON DELETE CASCADE,
    product_id    INTEGER NOT NULL REFERENCES products(id),
    hsn_code      VARCHAR(10),
    qty           NUMERIC(10,3) NOT NULL,
    rate          NUMERIC(12,2) NOT NULL,
    gst_rate      NUMERIC(5,2) DEFAULT 0.00,
    taxable_value NUMERIC(12,2) NOT NULL,
    cgst_amount   NUMERIC(10,2) DEFAULT 0.00,
    sgst_amount   NUMERIC(10,2) DEFAULT 0.00,
    igst_amount   NUMERIC(10,2) DEFAULT 0.00,
    total_amount  NUMERIC(12,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS coupons (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code            VARCHAR(30) UNIQUE NOT NULL,
    discount_type   VARCHAR(10) NOT NULL CHECK (discount_type IN ('PERCENT', 'FLAT')),
    discount_value  NUMERIC(10,2) NOT NULL,
    min_bill_amount NUMERIC(12,2) DEFAULT 0.00,
    max_discount    NUMERIC(10,2),
    valid_from      DATE DEFAULT CURRENT_DATE,
    valid_to        DATE,
    usage_limit     INTEGER,
    used_count      INTEGER DEFAULT 0,
    is_active       BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id   INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    order_id      INTEGER REFERENCES orders(id),
    txn_type      VARCHAR(10) NOT NULL CHECK (txn_type IN ('EARN', 'REDEEM', 'EXPIRE', 'ADJUST')),
    points        NUMERIC(10,2) NOT NULL,
    balance_after NUMERIC(10,2) NOT NULL,
    remarks       TEXT,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 10. SERVICE CENTER: AMC CONTRACTS & JOB CARDS
-- ============================================================

CREATE TABLE IF NOT EXISTS amc_contracts (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contract_no      VARCHAR(20) UNIQUE NOT NULL,
    shop_id          INTEGER NOT NULL REFERENCES shops(id),
    customer_id      INTEGER NOT NULL REFERENCES customers(id),
    plan_product_id  INTEGER REFERENCES products(id),
    covered_product  VARCHAR(150) NOT NULL,
    serial_no        VARCHAR(100),
    amc_type         VARCHAR(20) DEFAULT 'COMPREHENSIVE' CHECK (amc_type IN ('COMPREHENSIVE', 'NON_COMPREHENSIVE')),
    start_date       DATE NOT NULL,
    end_date         DATE NOT NULL,
    total_visits     INTEGER DEFAULT 4,
    completed_visits INTEGER DEFAULT 0,
    contract_value   NUMERIC(12,2) NOT NULL,
    order_id         INTEGER REFERENCES orders(id),
    status           VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED', 'RENEWED')),
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS service_job_cards (
    id                   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_no               VARCHAR(20) UNIQUE NOT NULL,
    job_type             VARCHAR(20) DEFAULT 'REPAIR' CHECK (job_type IN ('REPAIR', 'INSTALLATION', 'AMC_VISIT', 'WARRANTY_CLAIM', 'DEMO')),
    shop_id              INTEGER NOT NULL REFERENCES shops(id),
    customer_id          INTEGER NOT NULL REFERENCES customers(id),
    product_id           INTEGER REFERENCES products(id),
    product_name         VARCHAR(150) NOT NULL,
    serial_no            VARCHAR(100),
    warranty_status      VARCHAR(20) DEFAULT 'OUT_OF_WARRANTY' CHECK (warranty_status IN ('IN_WARRANTY', 'AMC_COVERED', 'OUT_OF_WARRANTY')),
    amc_contract_id      INTEGER REFERENCES amc_contracts(id) ON DELETE SET NULL,
    original_order_id    INTEGER REFERENCES orders(id),
    reported_issue       TEXT NOT NULL,
    accessories_received TEXT,
    diagnosis_notes      TEXT,
    assigned_tech_id     INTEGER REFERENCES users(id),
    estimated_cost       NUMERIC(12,2) DEFAULT 0.00,
    advance_amount       NUMERIC(12,2) DEFAULT 0.00,
    status               VARCHAR(25) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DIAGNOSING', 'WAITING_PARTS', 'IN_PROGRESS', 'READY', 'DELIVERED', 'BILLED', 'CANCELLED')),
    priority             VARCHAR(10) DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
    scheduled_date       TIMESTAMP,
    promised_delivery    TIMESTAMP,
    completed_at         TIMESTAMP,
    billed_order_id      INTEGER REFERENCES orders(id),
    created_by           INTEGER REFERENCES users(id),
    created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS job_card_items (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_card_id     INTEGER NOT NULL REFERENCES service_job_cards(id) ON DELETE CASCADE,
    product_id      INTEGER REFERENCES products(id),
    item_name       VARCHAR(150) NOT NULL,
    item_type       VARCHAR(15) DEFAULT 'SERVICE' CHECK (item_type IN ('GOODS', 'SERVICE')),
    hsn_sac_code    VARCHAR(10) DEFAULT '998714',
    qty             NUMERIC(10,3) NOT NULL DEFAULT 1,
    rate            NUMERIC(12,2) NOT NULL,
    gst_rate        NUMERIC(5,2) DEFAULT 18.00,
    is_covered_free BOOLEAN DEFAULT FALSE,
    stock_deducted  BOOLEAN DEFAULT FALSE,
    serial_no       VARCHAR(100),
    line_total      NUMERIC(12,2) NOT NULL
);

-- ============================================================
-- 11. STOCK TRANSFERS, NOTIFICATIONS, APPROVALS & AUDIT LOGS
-- ============================================================

CREATE TABLE IF NOT EXISTS stock_transfers (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transfer_no   VARCHAR(20) UNIQUE NOT NULL,
    from_shop_id  INTEGER NOT NULL REFERENCES shops(id),
    to_shop_id    INTEGER NOT NULL REFERENCES shops(id),
    challan_no    VARCHAR(20),
    status        VARCHAR(20) DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED')),
    dispatched_by INTEGER REFERENCES users(id),
    received_by   INTEGER REFERENCES users(id),
    dispatched_at TIMESTAMP,
    received_at   TIMESTAMP,
    remarks       TEXT,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_transfer_items (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transfer_id INTEGER NOT NULL REFERENCES stock_transfers(id) ON DELETE CASCADE,
    product_id  INTEGER NOT NULL REFERENCES products(id),
    qty         NUMERIC(10,3) NOT NULL,
    serial_id   INTEGER REFERENCES product_serials(id),
    serial_no   VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS notifications (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(255) NOT NULL,
    body       TEXT,
    is_read    BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS approval_requests (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id         INTEGER REFERENCES shops(id),
    request_type    VARCHAR(30) NOT NULL,
    reference_table VARCHAR(50),
    reference_id    INTEGER,
    requested_by    INTEGER NOT NULL REFERENCES users(id),
    approved_by     INTEGER REFERENCES users(id),
    request_payload JSONB,
    status          VARCHAR(15) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    reason          TEXT,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at     TIMESTAMP
);

CREATE TABLE IF NOT EXISTS salesperson_commissions (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        INTEGER NOT NULL REFERENCES users(id),
    order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    commission_amt NUMERIC(10,2) NOT NULL,
    status         VARCHAR(15) DEFAULT 'EARNED' CHECK (status IN ('EARNED', 'PAID', 'REVERSED')),
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shop_id     INTEGER REFERENCES shops(id),
    user_id     INTEGER REFERENCES users(id),
    action      VARCHAR(50) NOT NULL,
    entity_name VARCHAR(50) NOT NULL,
    entity_id   INTEGER,
    old_data    JSONB,
    new_data    JSONB,
    ip_address  VARCHAR(45),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
