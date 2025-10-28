#!/bin/bash

# DeployHub API Fresh Installation Script
# For Ubuntu Server

set -e

echo "======================================"
echo "DeployHub API Fresh Installation"
echo "======================================"

# Update system
echo "Updating system packages..."
sudo apt update && sudo apt upgrade -y

# Install Node.js 20.x
echo "Installing Node.js 20.x..."
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install required packages
echo "Installing required packages..."
sudo apt install -y git nginx certbot python3-certbot-nginx build-essential

# Install PM2 globally
echo "Installing PM2..."
sudo npm install -g pm2

# Create deployhub user
echo "Creating deployhub user..."
sudo useradd -m -s /bin/bash deployhub || echo "User already exists"

# Create directories
echo "Creating application directories..."
sudo mkdir -p /opt/deployhub-api
sudo mkdir -p /var/www/deployments
sudo chown -R deployhub:deployhub /opt/deployhub-api
sudo chown -R deployhub:deployhub /var/www/deployments

# Create server.js
echo "Creating server.js..."
sudo tee /opt/deployhub-api/server.js > /dev/null << 'SERVERJS'
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

// Database setup
const db = new sqlite3.Database('/opt/deployhub-api/deployhub.db');

function initDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        repository_url TEXT NOT NULL,
        branch TEXT DEFAULT 'main',
        framework TEXT,
        build_command TEXT,
        install_command TEXT,
        output_directory TEXT,
        root_directory TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS deployments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        status TEXT DEFAULT 'pending',
        commit_hash TEXT,
        commit_message TEXT,
        deployment_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME,
        build_log TEXT,
        FOREIGN KEY (project_id) REFERENCES projects(id)
      )`, (err) => {
        if (err) reject(err);
        else {
          console.log('Database tables initialized');
          resolve();
        }
      });
    });
  });
}

// API Key middleware
const authenticateApiKey = (req, res, next) => {
  const apiKey = req.headers['authorization']?.replace('Bearer ', '') || req.headers['x-api-key'];
  const validApiKey = '7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3';

  if (apiKey === validApiKey) {
    req.user = { id: 'api', role: 'admin' };
    next();
  } else {
    res.status(401).json({ error: 'Invalid API key' });
  }
};

// Routes
app.post('/api/deploy', authenticateApiKey, async (req, res) => {
  const { projectId, repositoryUrl, branch, framework, buildCommand, installCommand, outputDirectory } = req.body;

  try {
    // Create deployment record
    db.run(
      'INSERT INTO deployments (project_id, status, commit_hash) VALUES (?, ?, ?)',
      [projectId, 'building', 'manual-trigger'],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to create deployment' });
        }

        const deploymentId = this.lastID;
        res.json({ success: true, deploymentId });

        // Start deployment process
        performDeployment(deploymentId, projectId, repositoryUrl, branch, framework, buildCommand, installCommand, outputDirectory);
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/deployments/:id', authenticateApiKey, (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM deployments WHERE id = ?', [id], (err, deployment) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!deployment) {
      return res.status(404).json({ error: 'Deployment not found' });
    }
    res.json(deployment);
  });
});

async function performDeployment(deploymentId, projectId, repositoryUrl, branch, framework, buildCommand, installCommand, outputDirectory) {
  const deployPath = `/var/www/deployments/${projectId}`;
  let buildLog = '';

  const updateDeployment = (status, log) => {
    buildLog += log + '\n';
    db.run(
      'UPDATE deployments SET status = ?, build_log = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, buildLog, deploymentId]
    );
  };

  try {
    // Clone repository
    updateDeployment('building', 'Cloning repository...');
    await fs.rm(deployPath, { recursive: true, force: true });
    await execPromise(`git clone -b ${branch} ${repositoryUrl} ${deployPath}`);

    // Install dependencies
    updateDeployment('building', 'Installing dependencies...');
    await execPromise(`cd ${deployPath} && ${installCommand || 'npm install'}`);

    // Build
    updateDeployment('building', 'Building project...');
    await execPromise(`cd ${deployPath} && ${buildCommand || 'npm run build'}`);

    // Set up nginx
    const distPath = path.join(deployPath, outputDirectory || 'dist');
    const deploymentUrl = `http://deploy-${projectId}.example.com`;
    
    updateDeployment('ready', `Deployment successful! URL: ${deploymentUrl}`);
    
    db.run('UPDATE deployments SET deployment_url = ? WHERE id = ?', [deploymentUrl, deploymentId]);
  } catch (error) {
    updateDeployment('error', `Deployment failed: ${error.message}`);
  }
}

function execPromise(command) {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) reject(error);
      else resolve(stdout);
    });
  });
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// Initialize and start
const PORT = process.env.PORT || 3001;
const HOST = '0.0.0.0';

initDatabase()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`DeployHub Multi-User API running on ${HOST}:${PORT}`);
    });
  })
  .catch(error => {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  });
SERVERJS

# Create package.json
echo "Creating package.json..."
sudo tee /opt/deployhub-api/package.json > /dev/null << 'PACKAGEJSON'
{
  "name": "deployhub-api",
  "version": "1.0.0",
  "main": "server.js",
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5",
    "sqlite3": "^5.1.6"
  }
}
PACKAGEJSON

# Set ownership
sudo chown -R deployhub:deployhub /opt/deployhub-api

# Install dependencies
echo "Installing Node.js dependencies..."
cd /opt/deployhub-api
sudo -u deployhub npm install

# Set up PM2
echo "Setting up PM2..."
sudo -u deployhub pm2 start server.js --name deployhub-api
sudo -u deployhub pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u deployhub --hp /home/deployhub

echo ""
echo "======================================"
echo "Installation Complete!"
echo "======================================"
echo "API running on: http://localhost:3001"
echo "Health check: curl http://localhost:3001/health"
echo ""
echo "To manage the service:"
echo "  pm2 status"
echo "  pm2 logs deployhub-api"
echo "  pm2 restart deployhub-api"
echo ""

