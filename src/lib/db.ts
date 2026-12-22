import mysql from "mysql2/promise";

declare global {
  var __posPool: mysql.Pool | undefined;
}

function createPool() {
  return mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "pos_db",
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 10),
    maxIdle: Number(process.env.DB_POOL_SIZE ?? 10),
    idleTimeout: 60000,
    queueLimit: 0,
    connectTimeout: 10000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    decimalNumbers: true,
    // MySQL 8 memakai caching_sha2_password; tanpa TLS, kunci publik RSA
    // server perlu diambil agar login user bisa diverifikasi.
    allowPublicKeyRetrieval: true,
  });
}

// Reuse the pool across hot reloads in development.
export const pool = globalThis.__posPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalThis.__posPool = pool;
