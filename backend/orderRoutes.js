const express = require('express');
const crypto = require('crypto');
const { shards, getShard } = require('./db');

const router = express.Router();

router.post('/orders', async (req, res) => {
    const { customer_id, items } = req.body;

    if (!customer_id || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            message: 'customer_id dan items wajib diisi'
        });
    }

    const groupedItems = new Map();

    for (const item of items) {
        const quantity = Number(item.quantity);

        if (!item.product_id || !Number.isInteger(quantity) || quantity <= 0) {
            return res.status(400).json({
                message: 'Produk dan jumlah pembelian tidak valid'
            });
        }

        groupedItems.set(
            item.product_id,
            (groupedItems.get(item.product_id) || 0) + quantity
        );
    }

    const orderId = crypto.randomUUID();
    const orderDb = getShard(customer_id);
    const inventoryDb = shards.shard3;

    let orderCreated = false;
    let reservationsCreated = false;

    const itemsToOrder = [...groupedItems.entries()].map(
        ([product_id, quantity]) => ({ product_id, quantity })
    );

    try {
        // Tahap 1: Ambil informasi produk dari katalog Shard 3
        const productIds = itemsToOrder.map(item => item.product_id);
        const placeholders = productIds.map(() => '?').join(',');

        const [products] = await inventoryDb.query(
            `SELECT product_id, product_name, price
             FROM products
             WHERE product_id IN (${placeholders})`,
            productIds
        );

        if (products.length !== itemsToOrder.length) {
            return res.status(400).json({
                message: 'Satu atau lebih produk tidak ditemukan'
            });
        }

        const productMap = new Map(
            products.map(product => [product.product_id, product])
        );

        const totalAmount = itemsToOrder.reduce((total, item) => {
            const product = productMap.get(item.product_id);
            return total + Number(product.price) * item.quantity;
        }, 0);

        // Tahap 2: Buat pesanan pada shard pelanggan
        const orderConnection = await orderDb.getConnection();

        try {
            await orderConnection.beginTransaction();

            const [customers] = await orderConnection.query(
                'SELECT customer_id FROM customers WHERE customer_id = ?',
                [customer_id]
            );

            if (customers.length === 0) {
                await orderConnection.rollback();
                return res.status(404).json({
                    message: 'Pelanggan tidak ditemukan'
                });
            }

            await orderConnection.query(
                `INSERT INTO orders
                 (order_id, customer_id, total_amount, status)
                 VALUES (?, ?, ?, 'pending')`,
                [orderId, customer_id, totalAmount.toFixed(2)]
            );

            for (const item of itemsToOrder) {
                await orderConnection.query(
                    `INSERT INTO order_items
                     (order_item_id, order_id, product_id, quantity, price)
                     VALUES (?, ?, ?, ?, ?)`,
                    [
                        crypto.randomUUID(),
                        orderId,
                        item.product_id,
                        item.quantity,
                        productMap.get(item.product_id).price
                    ]
                );
            }

            await orderConnection.commit();
            orderCreated = true;
        } catch (error) {
            await orderConnection.rollback();
            throw error;
        } finally {
            orderConnection.release();
        }

        // Tahap 3: Reservasi stok pada Shard 3
        const reservationConnection = await inventoryDb.getConnection();

        try {
            await reservationConnection.beginTransaction();

            for (const item of itemsToOrder) {
                const [result] = await reservationConnection.query(
                    `UPDATE inventory
                     SET reserved_quantity = reserved_quantity + ?
                     WHERE product_id = ?
                     AND stock_quantity - reserved_quantity >= ?`,
                    [item.quantity, item.product_id, item.quantity]
                );

                if (result.affectedRows !== 1) {
                    throw new Error(
                        `Stok tidak mencukupi untuk produk ${item.product_id}`
                    );
                }

                await reservationConnection.query(
                    `INSERT INTO stock_reservations
                     (reservation_id, order_id, product_id, quantity, status)
                     VALUES (?, ?, ?, ?, 'reserved')`,
                    [
                        crypto.randomUUID(),
                        orderId,
                        item.product_id,
                        item.quantity
                    ]
                );
            }

            await reservationConnection.commit();
            reservationsCreated = true;
        } catch (error) {
            await reservationConnection.rollback();
            throw error;
        } finally {
            reservationConnection.release();
        }

        // Tahap 5: Tandai pesanan sebagai processing
        await orderDb.query(
            `UPDATE orders SET status = 'processing'
             WHERE order_id = ?`,
            [orderId]
        );

        // Tahap 4: Konfirmasi stok dan tandai reservasi committed
        const commitConnection = await inventoryDb.getConnection();

        try {
            await commitConnection.beginTransaction();

            for (const item of itemsToOrder) {
                const [result] = await commitConnection.query(
                    `UPDATE inventory
                     SET stock_quantity = stock_quantity - ?,
                         reserved_quantity = reserved_quantity - ?
                     WHERE product_id = ?
                     AND reserved_quantity >= ?
                     AND stock_quantity >= ?`,
                    [
                        item.quantity,
                        item.quantity,
                        item.product_id,
                        item.quantity,
                        item.quantity
                    ]
                );

                if (result.affectedRows !== 1) {
                    throw new Error('Gagal mengonfirmasi stok');
                }

                await commitConnection.query(
                    `UPDATE stock_reservations
                     SET status = 'committed'
                     WHERE order_id = ?
                     AND product_id = ?
                     AND status = 'reserved'`,
                    [orderId, item.product_id]
                );
            }

            await commitConnection.commit();
        } catch (error) {
            await commitConnection.rollback();
            throw error;
        } finally {
            commitConnection.release();
        }

        res.status(201).json({
            message: 'Pesanan berhasil dibuat',
            order_id: orderId,
            customer_shard: Object.entries(shards).find(
                ([, pool]) => pool === orderDb
            )[0],
            inventory_shard: 'shard3',
            total_amount: totalAmount.toFixed(2),
            status: 'processing'
        });

    } catch (error) {
        console.error('Saga error:', error);

        // Kompensasi: lepaskan reservasi jika masih berstatus reserved
        if (reservationsCreated) {
            let compensationConnection;

            try {
                compensationConnection = await inventoryDb.getConnection();
                await compensationConnection.beginTransaction();

                for (const item of itemsToOrder) {
                    const [rows] = await compensationConnection.query(
                        `SELECT quantity FROM stock_reservations
                         WHERE order_id = ? AND product_id = ?
                         AND status = 'reserved'`,
                        [orderId, item.product_id]
                    );

                    if (rows.length > 0) {
                        await compensationConnection.query(
                            `UPDATE inventory
                             SET reserved_quantity = reserved_quantity - ?
                             WHERE product_id = ?`,
                            [rows[0].quantity, item.product_id]
                        );

                        await compensationConnection.query(
                            `UPDATE stock_reservations
                             SET status = 'released'
                             WHERE order_id = ? AND product_id = ?
                             AND status = 'reserved'`,
                            [orderId, item.product_id]
                        );
                    }
                }

                await compensationConnection.commit();
            } catch (compensationError) {
                if (compensationConnection) {
                    await compensationConnection.rollback();
                }

                console.error('Kompensasi stok gagal:', compensationError);
            } finally {
                if (compensationConnection) {
                    compensationConnection.release();
                }
            }
        }

        // Kompensasi: batalkan pesanan pada shard pelanggan
        if (orderCreated) {
            try {
                await orderDb.query(
                    `UPDATE orders SET status = 'cancelled'
                     WHERE order_id = ?`,
                    [orderId]
                );
            } catch (compensationError) {
                console.error('Kompensasi pesanan gagal:', compensationError);
            }
        }

        res.status(500).json({
            message: 'Transaksi gagal. Sistem menjalankan kompensasi Saga.',
            detail: error.message,
            order_id: orderCreated ? orderId : null
        });
    }
});

module.exports = router;
