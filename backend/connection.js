const mysql = require('mysql2');
const { promisify } = require('util');

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'iagai',
    connectionLimit: 10
});

// Promisify the getConnection method
pool.getConnectionAsync = promisify(pool.getConnection).bind(pool);

module.exports = pool;