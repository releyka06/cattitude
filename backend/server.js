const express = require('express');
const cors = require('cors');
const path = require('path');
const { shards, getShard } = require('./db');
const orderRoutes = require('./orderRoutes');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use('/api', orderRoutes);
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/status', (req, res) => {
    res.json({
        application: 'Cattitude',
        status: 'running',
        message: 'Cattitude API is ready!'
    });
});



app.get('/api/customers/stats', async (req, res) => {
    try {
        const results = await Promise.all(
            Object.entries(shards).map(async ([shardName, db]) => {
                const [rows] = await db.query(
                    'SELECT COUNT(*) AS total FROM customers'
                );

                return {
                    shard: shardName,
                    total: rows[0].total
                };
            })
        );

        const grandTotal = results.reduce(
            (sum, item) => sum + Number(item.total), 0
        );

        res.json({
            total_customers: grandTotal,
            shard_statistics: results
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Gagal menghitung statistik pelanggan'
        });
    }
});


app.get('/api/customers/:id', async (req, res) => {
    try {
        const customerId = req.params.id;
        const db = getShard(customerId);

        const [rows] = await db.query(
            'SELECT customer_id, name, email, phone, address, created_at FROM customers WHERE customer_id = ?',
            [customerId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Pelanggan tidak ditemukan'
            });
        }

        res.json({
            shard: Object.entries(shards).find(
                ([, pool]) => pool === db
            )[0],
            data: rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Gagal mengambil data pelanggan'
        });
    }
});


app.get('/api/customers', async (req, res) => {
    try {
        const results = await Promise.all(
            Object.entries(shards).map(async ([shardName, db]) => {
                const [rows] = await db.query(
                    'SELECT customer_id, name, email, phone, address, created_at FROM customers'
                );

                return rows.map(customer => ({
                    ...customer,
                    shard: shardName
                }));
            })
        );

        const customers = results.flat();

        res.json({
            total: customers.length,
            data: customers
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Gagal mengambil data pelanggan dari seluruh shard'
        });
    }
});




app.get('/api/products', async (req, res) => {
    try {
        const [rows] = await shards.shard1.query(`
            SELECT
                p.product_id,
                p.product_name,
                p.description,
                p.price,
                p.image_url,
                c.category_name
            FROM products p
            JOIN categories c ON p.category_id = c.category_id
            ORDER BY p.product_id
        `);

        res.json({
            total: rows.length,
            data: rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Gagal mengambil data produk'
        });
    }
});

app.listen(PORT, () => {
    console.log(`Cattitude API berjalan di http://localhost:${PORT}`);
});
