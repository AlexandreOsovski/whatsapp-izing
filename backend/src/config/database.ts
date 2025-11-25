require("../app/config-env");

module.exports = {
  define: {
    charset: "utf8mb4",
    collate: "utf8mb4_bin"
  },
  pool: {
    max: Number(process.env.POSTGRES_POOL_MAX || "100"),
    min: Number(process.env.POSTGRES_POOL_MIN || "10"),
    acquire: Number(process.env.POSTGRES_POOL_ACQUIRE || "30000"),
    idle: Number(process.env.POSTGRES_POOL_IDLE || "10000")
  },
  dialect: process.env.DB_DIALECT || "postgres",
  timezone: "UTC",

  host: process.env.POSTGRESQL_SERVER || "postgres",
  port: process.env.POSTGRESQL_PORT_NUMBER || "5432",
  database: process.env.POSTGRESQL_DATABASE || "izing",
  username: process.env.POSTGRESQL_USER || "postgres",
  password: process.env.POSTGRESQL_PASSWORD || "postgres",

  logging: false
};
