INSERT INTO categories (category_id, category_name, description) VALUES
('cat-0001-0000-0000-000000000001', 'Cat Food', 'Makanan utama untuk kucing'),
('cat-0002-0000-0000-000000000002', 'Cat Treats', 'Camilan dan makanan ringan kucing'),
('cat-0003-0000-0000-000000000003', 'Cat Toys', 'Mainan untuk aktivitas dan hiburan kucing'),
('cat-0004-0000-0000-000000000004', 'Cat Care', 'Produk perawatan dan kesehatan kucing'),
('cat-0005-0000-0000-000000000005', 'Cat Accessories', 'Aksesori dan perlengkapan kucing'),
('cat-0006-0000-0000-000000000006', 'Cat Litter', 'Pasir dan perlengkapan kebersihan kucing');

INSERT INTO products
(product_id, category_id, product_name, description, price, image_url) VALUES
('prd-0001-0000-0000-000000000001', 'cat-0001-0000-0000-000000000001', 'Meow Daily Dry Food', 'Makanan kering untuk kebutuhan harian kucing', 85000, NULL),
('prd-0002-0000-0000-000000000002', 'cat-0001-0000-0000-000000000001', 'Kitty Salmon Wet Food', 'Makanan basah rasa salmon', 12000, NULL),
('prd-0003-0000-0000-000000000003', 'cat-0002-0000-0000-000000000002', 'Crunchy Chicken Treats', 'Camilan renyah rasa ayam', 25000, NULL),
('prd-0004-0000-0000-000000000004', 'cat-0002-0000-0000-000000000002', 'Creamy Tuna Snack', 'Camilan lembut rasa tuna', 18000, NULL),
('prd-0005-0000-0000-000000000005', 'cat-0003-0000-0000-000000000003', 'Fluffy Feather Wand', 'Mainan tongkat dengan bulu', 22000, NULL),
('prd-0006-0000-0000-000000000006', 'cat-0003-0000-0000-000000000003', 'Jingle Cat Ball', 'Bola mainan dengan lonceng', 15000, NULL),
('prd-0007-0000-0000-000000000007', 'cat-0004-0000-0000-000000000004', 'Gentle Cat Shampoo', 'Sampo lembut khusus kucing', 35000, NULL),
('prd-0008-0000-0000-000000000008', 'cat-0004-0000-0000-000000000004', 'Soft Grooming Brush', 'Sisir untuk perawatan bulu kucing', 28000, NULL),
('prd-0009-0000-0000-000000000009', 'cat-0005-0000-0000-000000000005', 'Cozy Cat Collar', 'Kalung nyaman untuk kucing', 20000, NULL),
('prd-0010-0000-0000-000000000010', 'cat-0005-0000-0000-000000000005', 'Cute Cat Bowl', 'Tempat makan dan minum kucing', 32000, NULL),
('prd-0011-0000-0000-000000000011', 'cat-0006-0000-0000-000000000006', 'Fresh Bentonite Litter', 'Pasir gumpal untuk kucing', 45000, NULL),
('prd-0012-0000-0000-000000000012', 'cat-0006-0000-0000-000000000006', 'Natural Cat Litter', 'Pasir kucing berbahan alami', 55000, NULL);
