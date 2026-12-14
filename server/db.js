// Database connection. The 2018 version had the host, user and password
// written into this file; they now come from the environment.
var mysql = require("mysql2");

var pool = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "isaddon",
    password: process.env.DB_PASSWORD || "isaddon",
    database: process.env.DB_NAME || "isaddon",
    waitForConnections: true,
    connectionLimit: 10
});

module.exports = pool;
