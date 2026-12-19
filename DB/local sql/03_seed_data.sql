
INSERT INTO roles (role_name) VALUES
('Admin'),
('Store Manager'),
('Cashier'),
('Sales Executive'),
('Service Technician'),
('Accountant')
ON CONFLICT (role_name) DO NOTHING;

INSERT INTO payment_modes (name) VALUES
('Cash'), ('UPI / G-Pay'), ('PhonePe'), ('Card'), ('Bank Transfer'), ('Credit')
ON CONFLICT (name) DO NOTHING;

INSERT INTO expense_categories (name) VALUES
('Shop Rent'), ('Staff Salary'), ('Electricity / EB'), ('Ice & Packing'), ('Transport / Fuel'), ('Maintenance')
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name) VALUES
('Repair & Maintenance'),
('Installation Services'),
('AMC & Extended Warranty')
ON CONFLICT (name) DO NOTHING;

-- Default global billing settings (shop_id NULL = global fallback)
INSERT INTO tbl_billing_settings (shop_id, enable_gst, gst_reg_type, default_tax_inclusive, print_format)
SELECT NULL, TRUE, 'REGULAR', TRUE, 'THERMAL_80'
WHERE NOT EXISTS (SELECT 1 FROM tbl_billing_settings WHERE shop_id IS NULL);
WITH new_user AS (
    INSERT INTO users (
        username,
        email,
        phoneno,
        password_hash,
        is_active
    )
    VALUES (
        'Subhash Balaji',
        'subhashbalajims@gmail.com',
        NULL,
        NULL,
        TRUE
    )
    ON CONFLICT (email) DO UPDATE
    SET is_active = TRUE
    RETURNING id
)
INSERT INTO user_roles (user_id, role_id)
SELECT
    new_user.id,
    roles.id
FROM new_user
CROSS JOIN roles
WHERE LOWER(roles.role_name) = 'admin'
ON CONFLICT (user_id, role_id) DO NOTHING;