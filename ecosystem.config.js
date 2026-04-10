/**
 * PM2 Ecosystem Config — Notetaker Buddy
 *
 * Start daemon:   npx pm2 start ecosystem.config.js
 * Status:         npx pm2 status
 * Logs:           npx pm2 logs
 * Restart:        npx pm2 restart notetaker-server
 * Stop:           npx pm2 stop notetaker-server
 * Stop + remove:  npx pm2 delete notetaker-server
 * Auto-start on boot (Linux/macOS): npx pm2 startup && npx pm2 save
 */
module.exports = {
  apps: [
    {
      name: 'notetaker-server',
      script: './server/index.js',
      cwd: __dirname,

      // Restart policy
      watch: false,                  // set true to auto-reload on file changes (dev)
      autorestart: true,
      max_restarts: 10,
      restart_delay: 2000,
      min_uptime: '5s',

      // Environment
      env: {
        NODE_ENV: 'production',
        PORT: 3001
      },
      env_development: {
        NODE_ENV: 'development',
        PORT: 3001,
        watch: true,
        ignore_watch: ['node_modules', 'uploads', 'data', '*.log']
      },

      // Logging
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: './logs/server-error.log',
      out_file: './logs/server-out.log',
      merge_logs: true,

      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 8000
    }
  ]
}
