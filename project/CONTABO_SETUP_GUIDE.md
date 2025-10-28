# DeployHub on Contabo with Coolify

## Overview

YES, it will work with Coolify on Contabo! Here's how to set it up:

## Two Deployment Options

### Option 1: Deploy via Coolify (Recommended)

**Pros:**
- Automatic SSL certificates
- Built-in monitoring and logging
- Easy environment management
- Zero-downtime deployments
- Web-based management

**Steps:**

1. **Push your code to a Git repository** (GitHub, GitLab, etc.)

2. **In Coolify:**
   - Create new "Resource" → "Application"
   - Select your Git repository
   - Choose "Node.js" as the build pack
   - Set environment variables:
     - `PORT=3001`
     - `NODE_ENV=production`
   - Set build settings:
     - Install Command: `npm install`
     - Start Command: `node server.js`
   - Deploy!

3. **Coolify will automatically:**
   - Clone your repository
   - Install dependencies
   - Start your application with PM2
   - Set up reverse proxy with Caddy
   - Generate SSL certificates

### Option 2: Deploy Directly on Contabo VPS

**Use this if:**
- You want more control
- You need to customize nginx/server configuration
- You're running multiple services outside Coolify

**Steps:**
1. SSH into your Contabo server
2. Run the `fresh-install-setup.sh` script
3. Manually configure nginx/domain

## Recommended Approach for Your Use Case

Since you're building a **hosting platform** (like Vercel/Netlify), I recommend:

### Hybrid Setup:

1. **Deploy the API via Coolify:**
   - Your Express API runs as a Coolify app
   - Gets automatic SSL, monitoring, logs
   - Easy to update and manage

2. **User deployments go to the VPS directly:**
   - User projects deploy to `/var/www/deployments/`
   - Your API manages these deployments
   - Each gets its own nginx config

## Contabo-Specific Considerations

**Server Specs:**
- Minimum: 2 vCPU, 4GB RAM (for small scale)
- Recommended: 4 vCPU, 8GB RAM (for production)

**Networking:**
- Contabo provides static IP
- You can point your domain DNS to this IP
- Coolify handles reverse proxy automatically

**Storage:**
- Use separate directory for user deployments: `/var/www/deployments/`
- This keeps Coolify's data separate from user data

## Complete Setup Steps (Hybrid Approach)

### 1. Install Coolify on Contabo

```bash
# SSH into your Contabo VPS
ssh root@YOUR_CONTABO_IP

# Install Coolify (official one-liner)
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

### 2. Access Coolify

- Open browser: `http://YOUR_CONTABO_IP:8000`
- Complete initial setup
- Add your domain

### 3. Deploy DeployHub API via Coolify

- Create new application in Coolify
- Point to your Git repository
- Configure as Node.js app
- Deploy

### 4. Set up deployment directories

```bash
# Create directory for user deployments
mkdir -p /var/www/deployments
chown -R coolify:coolify /var/www/deployments

# Create SQLite database directory
mkdir -p /opt/deployhub-data
chown -R coolify:coolify /opt/deployhub-data
```

### 5. Update your API to use persistent storage

In Coolify, mount volumes:
- `/opt/deployhub-data:/app/data` (for SQLite database)
- `/var/www/deployments:/app/deployments` (for user projects)

## Domain Setup

### For Your API:
- Point `api.yourdomain.com` to Contabo IP
- Coolify handles SSL automatically

### For User Deployments:
- Use wildcard DNS: `*.deployments.yourdomain.com` → Contabo IP
- Configure nginx to route to user deployment folders
- Use Certbot for wildcard SSL: `certbot certonly --dns-*`

## Cost Estimate (Contabo)

- **VPS M (4 vCPU, 8GB RAM):** ~$7/month
- **Storage:** Included (200GB SSD)
- **Bandwidth:** 32TB included
- **Total:** ~$7-10/month

## Do You Want Me To:

1. ✅ **Create a Coolify-ready setup** (docker-compose, Dockerfile, etc.)?
2. ✅ **Create deployment scripts for Contabo**?
3. ✅ **Set up the hybrid architecture**?
4. ✅ **Configure nginx for wildcard user deployments**?

Let me know what you'd like to set up!
