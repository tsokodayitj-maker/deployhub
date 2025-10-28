const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

const DATABASE_PATH = process.env.DATABASE_PATH || '/app/data/deployhub.db';
const DEPLOYMENTS_DIR = process.env.DEPLOYMENTS_DIR || '/app/deployments';

const db = new sqlite3.Database(DATABASE_PATH);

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

const authenticateApiKey = (req, res, next) => {
  const apiKey = req.headers['authorization']?.replace('Bearer ', '') || req.headers['x-api-key'];
  const validApiKey = process.env.API_KEY || '7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3';

  if (apiKey === validApiKey) {
    req.user = { id: 'api', role: 'admin' };
    next();
  } else {
    res.status(401).json({ error: 'Invalid API key' });
  }
};

app.post('/api/deploy', authenticateApiKey, async (req, res) => {
  const { projectId, repositoryUrl, branch, framework, buildCommand, installCommand, outputDirectory } = req.body;

  try {
    db.run(
      'INSERT INTO deployments (project_id, status, commit_hash) VALUES (?, ?, ?)',
      [projectId, 'building', 'manual-trigger'],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to create deployment' });
        }

        const deploymentId = this.lastID;
        res.json({ success: true, deploymentId });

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

app.get('/api/projects', authenticateApiKey, (req, res) => {
  db.all('SELECT * FROM projects ORDER BY created_at DESC', (err, projects) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(projects);
  });
});

app.post('/api/projects', authenticateApiKey, (req, res) => {
  const { name, repositoryUrl, branch, framework, buildCommand, installCommand, outputDirectory } = req.body;

  db.run(
    'INSERT INTO projects (user_id, name, repository_url, branch, framework, build_command, install_command, output_directory) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [1, name, repositoryUrl, branch || 'main', framework, buildCommand, installCommand, outputDirectory],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to create project' });
      }
      res.json({ success: true, projectId: this.lastID });
    }
  );
});

async function performDeployment(deploymentId, projectId, repositoryUrl, branch, framework, buildCommand, installCommand, outputDirectory) {
  const deployPath = path.join(DEPLOYMENTS_DIR, projectId.toString());
  let buildLog = '';

  const updateDeployment = (status, log) => {
    buildLog += log + '\n';
    db.run(
      'UPDATE deployments SET status = ?, build_log = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, buildLog, deploymentId]
    );
  };

  try {
    updateDeployment('building', 'Cloning repository...');
    await fs.rm(deployPath, { recursive: true, force: true });
    await execPromise(`git clone -b ${branch} ${repositoryUrl} ${deployPath}`);

    updateDeployment('building', 'Installing dependencies...');
    await execPromise(`cd ${deployPath} && ${installCommand || 'npm install'}`);

    updateDeployment('building', 'Building project...');
    await execPromise(`cd ${deployPath} && ${buildCommand || 'npm run build'}`);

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
    exec(command, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(error);
      else resolve(stdout);
    });
  });
}

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: DATABASE_PATH,
    deploymentsDir: DEPLOYMENTS_DIR
  });
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3001;
const HOST = '0.0.0.0';

initDatabase()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`DeployHub API running on ${HOST}:${PORT}`);
      console.log(`Database: ${DATABASE_PATH}`);
      console.log(`Deployments: ${DEPLOYMENTS_DIR}`);
    });
  })
  .catch(error => {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  });
