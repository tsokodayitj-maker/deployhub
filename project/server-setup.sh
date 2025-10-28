#!/bin/bash
set -e

echo "Setting up DeployHub API Server on Contabo..."

# Create API directory
mkdir -p /opt/deployhub-api
cd /opt/deployhub-api

# Create package.json
cat > package.json << 'PKGJSON'
{
  "name": "deployhub-api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1"
  }
}
PKGJSON

# Create .env file
cat > .env << 'ENVFILE'
PORT=3001
API_KEY=7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3
NODE_ENV=production
DEPLOYMENTS_DIR=/var/www/deployments
SITES_DIR=/var/www/sites
ENVFILE

# Create server.js
cat > server.js << 'SERVERJS'
import express from 'express';
import cors from 'cors';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const execAsync = promisify(exec);
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const authenticateAPIKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey || apiKey !== process.env.API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

app.post('/api/deploy', authenticateAPIKey, async (req, res) => {
  try {
    const { projectId, repoUrl, branch = 'main', buildCommand, outputDir } = req.body;

    if (!projectId || !repoUrl) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    console.log(`Starting deployment for project: ${projectId}`);

    const deploymentId = `${projectId}-${Date.now()}`;
    const deployDir = path.join(process.env.DEPLOYMENTS_DIR, deploymentId);
    const siteDir = path.join(process.env.SITES_DIR, projectId);

    await fs.mkdir(deployDir, { recursive: true });
    await fs.mkdir(siteDir, { recursive: true });

    console.log(`Cloning repository: ${repoUrl}`);
    await execAsync(`git clone --depth 1 --branch ${branch} ${repoUrl} ${deployDir}`);

    console.log('Installing dependencies...');
    await execAsync('npm install', { cwd: deployDir });

    if (buildCommand) {
      console.log(`Running build command: ${buildCommand}`);
      await execAsync(buildCommand, { cwd: deployDir });
    }

    const buildOutput = path.join(deployDir, outputDir || 'dist');
    console.log(`Copying build output from ${buildOutput} to ${siteDir}`);
    await execAsync(`rsync -av --delete ${buildOutput}/ ${siteDir}/`);

    await execAsync(`chown -R www-data:www-data ${siteDir}`);

    console.log(`Deployment completed: ${deploymentId}`);

    res.json({
      success: true,
      deploymentId,
      message: 'Deployment completed successfully'
    });

  } catch (error) {
    console.error('Deployment error:', error);
    res.status(500).json({
      error: 'Deployment failed',
      message: error.message
    });
  }
});

app.post('/api/nginx/config', authenticateAPIKey, async (req, res) => {
  try {
    const { domain, projectId } = req.body;

    if (!domain || !projectId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const siteDir = path.join(process.env.SITES_DIR, projectId);
    const configPath = `/etc/nginx/sites-available/${domain}`;

    const nginxConfig = `
server {
    listen 80;
    listen [::]:80;
    server_name ${domain};

    root ${siteDir};
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
}
`;

    await fs.writeFile(configPath, nginxConfig);
    await execAsync(`ln -sf ${configPath} /etc/nginx/sites-enabled/${domain}`);
    await execAsync('nginx -t');
    await execAsync('systemctl reload nginx');

    res.json({
      success: true,
      message: 'Nginx configuration created successfully'
    });

  } catch (error) {
    console.error('Nginx config error:', error);
    res.status(500).json({
      error: 'Failed to configure nginx',
      message: error.message
    });
  }
});

app.post('/api/ssl/install', authenticateAPIKey, async (req, res) => {
  try {
    const { domain, email } = req.body;

    if (!domain || !email) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    console.log(`Installing SSL certificate for ${domain}`);

    await execAsync(
      `certbot --nginx -d ${domain} --non-interactive --agree-tos --email ${email}`
    );

    res.json({
      success: true,
      message: 'SSL certificate installed successfully'
    });

  } catch (error) {
    console.error('SSL installation error:', error);
    res.status(500).json({
      error: 'Failed to install SSL certificate',
      message: error.message
    });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DeployHub API listening on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});
SERVERJS

# Install dependencies
echo "Installing dependencies..."
npm install

# Create systemd service
cat > /etc/systemd/system/deployhub-api.service << 'SERVICE'
[Unit]
Description=DeployHub API Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/deployhub-api
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
SERVICE

# Enable and start service
systemctl daemon-reload
systemctl enable deployhub-api
systemctl start deployhub-api

echo "API Server setup complete!"
echo "Status: $(systemctl is-active deployhub-api)"
