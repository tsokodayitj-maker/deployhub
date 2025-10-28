# Complete Coolify Setup Guide for DeployHub

## Step-by-Step Instructions

### Part 1: Server Setup (One Time)

1. **SSH into your Contabo server:**
   ```bash
   ssh root@YOUR_CONTABO_IP
   ```

2. **Run the setup script:**
   ```bash
   curl -fsSL https://raw.githubusercontent.com/YOUR_REPO/main/contabo-setup.sh | bash
   ```

   OR manually:
   ```bash
   # Upload the contabo-setup.sh file
   scp contabo-setup.sh root@YOUR_CONTABO_IP:/root/

   # Run it
   ssh root@YOUR_CONTABO_IP
   chmod +x contabo-setup.sh
   ./contabo-setup.sh
   ```

3. **Access Coolify:**
   - Open browser: `http://YOUR_CONTABO_IP:8000`
   - Create admin account
   - Set your email and password

### Part 2: Push Code to Git Repository

1. **Create a new GitHub/GitLab repository** (e.g., `deployhub-api`)

2. **Push the API code:**
   ```bash
   cd api/
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin YOUR_GIT_REPO_URL
   git push -u origin main
   ```

### Part 3: Deploy in Coolify (Fill the Form)

#### Step 1: Create New Application

1. Click **"+ New Resource"**
2. Select **"Application"**
3. Choose **"Public Repository"** or connect your GitHub account

#### Step 2: Git Configuration

Fill in these fields:

```
Git Repository URL: https://github.com/YOUR_USERNAME/deployhub-api
Branch: main
Build Pack: Dockerfile (auto-detected)
```

#### Step 3: General Settings

```
Name: deployhub-api
Description: DeployHub deployment API
```

#### Step 4: Build Settings

```
Dockerfile Location: ./Dockerfile
Docker Compose File: (leave empty - we use Dockerfile)
Base Directory: / (or leave default)
```

#### Step 5: Environment Variables

Click **"+ Add"** for each variable:

```
PORT = 3001
NODE_ENV = production
API_KEY = 7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3
DATABASE_PATH = /app/data/deployhub.db
DEPLOYMENTS_DIR = /app/deployments
```

#### Step 6: Volumes (IMPORTANT!)

Click **"+ Add Volume"** twice:

**Volume 1:**
```
Source: /opt/deployhub-data
Destination: /app/data
```

**Volume 2:**
```
Source: /var/www/deployments
Destination: /app/deployments
```

#### Step 7: Network & Port

```
Port: 3001
Expose Port: Yes (check the box)
```

#### Step 8: Health Check

```
Health Check Path: /health
Health Check Port: 3001
```

#### Step 9: Domain (Optional but Recommended)

If you have a domain:

```
Domain: api.yourdomain.com
Generate SSL: Yes (check the box)
```

Make sure you've pointed `api.yourdomain.com` to your Contabo IP in DNS.

#### Step 10: Deploy!

1. Click **"Save"**
2. Click **"Deploy"**
3. Watch the build logs
4. Wait for "Deployment successful" message

---

## Verification

### Test the API:

```bash
# Health check
curl http://YOUR_CONTABO_IP:3001/health

# Or if you set up a domain:
curl https://api.yourdomain.com/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2025-10-28T...",
  "database": "/app/data/deployhub.db",
  "deploymentsDir": "/app/deployments"
}
```

### Test deployment endpoint:

```bash
curl -X POST http://YOUR_CONTABO_IP:3001/api/projects \
  -H "Authorization: Bearer 7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Project",
    "repositoryUrl": "https://github.com/example/repo",
    "branch": "main",
    "framework": "vite",
    "buildCommand": "npm run build",
    "installCommand": "npm install",
    "outputDirectory": "dist"
  }'
```

---

## Coolify Dashboard Features

Once deployed, you can:

- **View Logs:** Real-time application logs
- **Restart:** Restart the application
- **Redeploy:** Pull latest code and redeploy
- **Shell Access:** Open terminal inside container
- **Metrics:** CPU, Memory, Network usage
- **Environment Variables:** Edit without redeploying

---

## Common Issues

### Issue: Build fails with "Cannot find Dockerfile"

**Solution:** Make sure Dockerfile is in the root of your repository.

### Issue: Container starts but health check fails

**Solution:**
1. Check logs in Coolify dashboard
2. Verify port 3001 is correct
3. Test health endpoint manually

### Issue: Database not persisting

**Solution:** Verify volumes are correctly mounted:
- `/opt/deployhub-data:/app/data`
- `/var/www/deployments:/app/deployments`

### Issue: Can't access API from frontend

**Solution:**
1. Ensure port 3001 is exposed in Coolify
2. Update your frontend `.env`:
   ```
   VITE_API_URL=http://YOUR_CONTABO_IP:3001
   # or
   VITE_API_URL=https://api.yourdomain.com
   ```

---

## Updating Your Application

When you push new code:

1. Push to your Git repository:
   ```bash
   git add .
   git commit -m "Update"
   git push
   ```

2. In Coolify:
   - Click **"Redeploy"**
   - Or enable **"Auto Deploy"** for automatic deployments on push

---

## Domain Setup

### A. Point Domain to Server

In your domain DNS settings (Cloudflare, Namecheap, etc.):

```
Type: A Record
Name: api (or @)
Value: YOUR_CONTABO_IP
TTL: Auto or 3600
```

For wildcard user deployments:
```
Type: A Record
Name: *
Value: YOUR_CONTABO_IP
TTL: Auto or 3600
```

### B. SSL Certificate

Coolify handles this automatically when you:
1. Add domain in Coolify settings
2. Check "Generate SSL Certificate"
3. Wait 1-2 minutes for certificate generation

---

## Cost Breakdown

**Contabo VPS M:**
- 4 vCPU, 8GB RAM, 200GB SSD
- ~$7/month
- Includes 32TB bandwidth

**No additional costs** for:
- Coolify (free, open-source)
- SSL certificates (Let's Encrypt - free)
- Docker (free)

---

## Next Steps

1. ✅ Set up frontend environment variables
2. ✅ Configure webhook endpoints for GitHub
3. ✅ Set up monitoring/alerts in Coolify
4. ✅ Configure backup strategy for SQLite database

---

## Support

If you run into issues:

1. **Check Coolify logs:** Dashboard → Application → Logs
2. **Check server logs:** `docker logs deployhub-api`
3. **Verify volumes:** `ls -la /opt/deployhub-data`
4. **Test health endpoint:** `curl http://localhost:3001/health`

---

## Security Notes

- Change the default API_KEY to something secure
- Use HTTPS with domain + SSL
- Keep Coolify updated
- Regular backups of `/opt/deployhub-data`
- Restrict SSH access (use SSH keys, disable password auth)
