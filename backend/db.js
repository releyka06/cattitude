const mysql = require('mysql2/promise');
const crc32 = require('crc-32');
require('dotenv').config();

const dbConfig = {
    host: '127.0.0.1',
    user: 'root',
    password: process.env.MYSQL_ROOT_PASSWORD,
    allowPublicKeyRetrieval: true,
    database: process.env.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

const shardCount = Number(process.env.SHARD_COUNT || 3);

if (![1, 2, 3].includes(shardCount)) {
    throw new Error('SHARD_COUNT harus bernilai 1, 2, atau 3');
}

const allShards = {
    shard1: mysql.createPool({ ...dbConfig, port: 3307 }),
    shard2: mysql.createPool({ ...dbConfig, port: 3308 }),
    shard3: mysql.createPool({ ...dbConfig, port: 3309 })
};

const shards = Object.fromEntries(
    Object.entries(allShards).slice(0, shardCount)
);

function getShard(customerId) {
    const hash = crc32.str(String(customerId)) >>> 0;
    const shardNumber = (hash % 3) + 1;

    return shards[`shard${shardNumber}`];
}

module.exports = { shards, getShard, shardCount };
