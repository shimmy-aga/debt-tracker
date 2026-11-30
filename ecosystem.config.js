module.exports = {
  apps: [{
    name: "debt-tracker",
    script: "server.js",
    cwd: "/opt/debt-tracker",
    env: { NODE_ENV: "production", PORT: 3000, DB_PATH: "/var/lib/debt-tracker/debt.db" }
  }]
};