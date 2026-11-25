module.exports = {
  apps: [
    {
      name: "backend-ac",
      cwd: __dirname,
      script: "src/index.js",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      time: true,
      max_memory_restart: "512M",
      env_production: {
        NODE_ENV: "production",
        PORT: "3001",
        TZ: "Asia/Jakarta",
      },
    },
  ],
};
