#!/bin/bash
set -e

echo "=================================="
echo "DeployHub Contabo Server Setup"
echo "=================================="
echo ""

if [ "$EUID" -ne 0 ]; then
  echo "Please run as root or with sudo"
  exit 1
fi

echo "This script will configure your Contabo server for DeployHub deployments."
echo ""

echo "[1/10] Updating system packages..."
apt-get update
apt-get upgrade -y

echo "[2/10] Installing required packages..."
apt-get install -y \
  nginx \
  git \
  curl \
  wget \
  certbot \
  python3-certbot-nginx \
  build-essential \
  software-properties-common

echo "[3/10] Installing Node.js 20..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "[4/10] Installing npm and yarn..."
npm install -g npm@latest
npm install -g yarn

echo "[5/10] Creating deployment directories..."
mkdir -p /var/www/deployments
mkdir -p /var/www/sites
mkdir -p /var/www/certbot
chown -R www-data:www-data /var/www

echo "[6/10] Configuring Nginx..."
cat > /etc/nginx/nginx.conf << 'EOF'
user www-data;
worker_processes auto;
pid /run/nginx.pid;
include /etc/nginx/modules-enabled/*.conf;

events {
    worker_connections 2048;
    multi_accept on;
}

http {
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    server_tokens off;

    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;

    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml+rss application/atom+xml image/svg+xml;

    include /etc/nginx/conf.d/*.conf;
    include /etc/nginx/sites-enabled/*;
}
EOF

echo "[7/10] Creating default Nginx configuration..."
rm -f /etc/nginx/sites-enabled/default
cat > /etc/nginx/sites-available/deployhub << 'EOF'
# DeployHub Default Configuration
# This file will be automatically updated by DeployHub

server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 404;
    }
}
EOF

ln -sf /etc/nginx/sites-available/deployhub /etc/nginx/sites-enabled/deployhub

echo "[8/10] Testing Nginx configuration..."
nginx -t

echo "[9/10] Starting services..."
systemctl enable nginx
systemctl restart nginx

echo "[10/10] Setting up firewall..."
if command -v ufw &> /dev/null; then
    ufw allow 'Nginx Full'
    ufw allow OpenSSH
    echo "Firewall configured (use 'ufw enable' to activate)"
fi

echo ""
echo "=================================="
echo "Setup Complete!"
echo "=================================="
echo ""
echo "Your Contabo server is now ready for DeployHub deployments."
echo ""
echo "Next steps:"
echo "1. Note your server's public IP address: $(curl -s ifconfig.me)"
echo "2. Add the following environment variables to your Supabase Edge Functions:"
echo "   - CONTABO_HOST: $(curl -s ifconfig.me)"
echo "   - CONTABO_USER: root"
echo "   - CONTABO_SSH_KEY: /path/to/your/ssh/private/key"
echo "   - LETSENCRYPT_EMAIL: your-email@example.com"
echo ""
echo "3. Configure GitHub webhooks to point to:"
echo "   https://YOUR_SUPABASE_URL/functions/v1/github-webhook"
echo ""
echo "4. Update DNS for your custom domains to point to this server's IP"
echo ""
echo "Server Information:"
echo "  - Nginx: $(nginx -v 2>&1 | grep -oP 'nginx/\K[0-9.]+')"
echo "  - Node.js: $(node -v)"
echo "  - npm: $(npm -v)"
echo "  - Deployment Directory: /var/www/deployments"
echo "  - Sites Directory: /var/www/sites"
echo ""
