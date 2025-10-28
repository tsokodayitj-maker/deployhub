# Deploy Your App to Coolify - Complete Guide

## What You're Deploying
Your React frontend app (Netlify alternative dashboard) to Coolify on your Contabo server.

---

## Step 1: Push Code to GitHub

### 1.1 Create a new GitHub repository
Go to https://github.com/new and create a repository (e.g., `deployhub-frontend`)

### 1.2 Push your code
```bash
# In your project directory (where package.json is)
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/deployhub-frontend.git
git push -u origin main
```

**✅ Checkpoint:** Your code should now be visible on GitHub

---

## Step 2: Access Coolify

### 2.1 Open Coolify in your browser
```
http://213.199.40.251:8000
```

### 2.2 Login
Use the credentials you created when setting up Coolify

**✅ Checkpoint:** You should see the Coolify dashboard

---

## Step 3: Create New Application

### 3.1 Click the big "+" button or "New Resource"

### 3.2 Choose "Application"

### 3.3 Select Source Type
- Choose **"Public Repository"** (if your repo is public)
- OR **"GitHub App"** (if private - you'll need to connect your GitHub account first)

**✅ Checkpoint:** You should now see a form

---

## Step 4: Fill Out the Form - EXACT VALUES

Here's exactly what to put in each field:

### Tab 1: General

| Field | Value |
|-------|-------|
| **Name** | `deployhub-frontend` |
| **Description** | `DeployHub dashboard application` |

### Tab 2: Source

| Field | Value |
|-------|-------|
| **Git Repository** | `https://github.com/YOUR_USERNAME/deployhub-frontend` |
| **Branch** | `main` |
| **Build Pack** | `Dockerfile` (should auto-detect) |

### Tab 3: Build

| Field | Value |
|-------|-------|
| **Dockerfile Location** | `./Dockerfile` (or just leave as default) |
| **Docker Compose File** | Leave empty |
| **Base Directory** | `/` (or leave as default) |

### Tab 4: Environment Variables

Click **"+ Add"** for each variable:

| Name | Value |
|------|-------|
| `VITE_SUPABASE_URL` | `https://lfuqodcfyktzfvyhfjeu.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmdXFvZGNmeWt0emZ2eWhmamV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE0MjU5NzAsImV4cCI6MjA3NzAwMTk3MH0.ioyXEDos3VrPXoaGoYQfsraQvmcziCOD_gknjukQXGU` |
| `VITE_API_URL` | `http://213.199.40.251:3001` |
| `VITE_API_KEY` | `7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3` |

**Important:** Make sure to check the box that says **"Available at Build Time"** for all VITE_ variables!

### Tab 5: Network & Ports

| Field | Value |
|-------|-------|
| **Port** | `80` |
| **Expose Publicly** | ✅ Check this box |

### Tab 6: Domains (Optional but Recommended)

If you have a domain:

| Field | Value |
|-------|-------|
| **Domain** | `app.yourdomain.com` (or whatever you want) |
| **Generate SSL Certificate** | ✅ Check this box |

**Before this works:** Go to your domain DNS settings (Cloudflare, Namecheap, etc.) and add:
```
Type: A
Name: app (or whatever subdomain you chose)
Value: 213.199.40.251
TTL: Auto
```

If you DON'T have a domain, leave this blank and access via IP.

---

## Step 5: Deploy!

### 5.1 Click "Save" at the bottom

### 5.2 Click "Deploy" button

### 5.3 Watch the build logs
You'll see:
- Cloning repository...
- Building Docker image...
- Starting container...
- Deployment successful ✅

**This takes 2-5 minutes on first deploy**

**✅ Checkpoint:** Status should show "Running" in green

---

## Step 6: Access Your App

### Option A: With Domain
```
https://app.yourdomain.com
```

### Option B: Without Domain
Coolify will show you the URL in the dashboard, something like:
```
http://213.199.40.251:RANDOM_PORT
```

**✅ Checkpoint:** Your app should load! You should see the login/signup page.

---

## Troubleshooting

### Build Fails: "Cannot find Dockerfile"
**Solution:** Make sure Dockerfile is in the root of your repository (same level as package.json)

### App loads but can't connect to Supabase
**Solution:** Check environment variables in Coolify:
1. Go to your app in Coolify
2. Click "Environment Variables"
3. Make sure all VITE_ variables have "Build Time" checked
4. Click "Restart" to rebuild with new variables

### Port already in use
**Solution:** Coolify will automatically assign a new port. Just use the URL Coolify gives you.

### Can't access via domain
**Solution:**
1. Check DNS has propagated: `nslookup app.yourdomain.com`
2. Should point to `213.199.40.251`
3. Wait 5-10 minutes for DNS propagation
4. Check SSL certificate was generated in Coolify

### Container keeps restarting
**Solution:**
1. Check logs in Coolify dashboard
2. Most likely: environment variables missing or wrong
3. Verify Dockerfile exists and is correct

---

## Making Updates

When you push new code to GitHub:

### Option 1: Manual Deploy (Default)
1. Push code: `git push`
2. Go to Coolify dashboard
3. Click "Redeploy" button
4. Wait for new build

### Option 2: Auto Deploy (Recommended)
1. In Coolify, go to your app settings
2. Find "Automatic Deployment" section
3. Check "Auto Deploy on Push"
4. Save

Now every time you push to main, Coolify automatically redeploys!

---

## Monitoring Your App

In Coolify dashboard you can:

- **View Logs:** Real-time application logs
- **Restart:** Restart the container
- **Stop/Start:** Control the application
- **Shell Access:** Open terminal inside container
- **Metrics:** CPU, Memory, Network usage
- **Edit Environment Variables:** Change variables without rebuilding

---

## Summary Checklist

Before you start:
- ✅ Code pushed to GitHub
- ✅ Coolify accessible at http://213.199.40.251:8000
- ✅ Dockerfile exists in project root

To deploy:
- ✅ Create new Application in Coolify
- ✅ Connect GitHub repository
- ✅ Add all 4 environment variables (VITE_*)
- ✅ Check "Build Time" for all VITE_ variables
- ✅ Set port to 80
- ✅ Click Deploy
- ✅ Wait 2-5 minutes
- ✅ Access your app!

---

## Need Help?

If you get stuck:

1. **Check Coolify logs:** Dashboard → Your App → Logs
2. **Verify Dockerfile:** Make sure it exists and is committed to Git
3. **Check environment variables:** All VITE_ variables must have "Build Time" checked
4. **Verify GitHub URL:** Make sure the repository URL is correct and accessible

---

## What's Next?

Once deployed, you can:

1. Set up a custom domain with SSL
2. Enable auto-deploy on push
3. Set up monitoring and alerts
4. Scale your application (add more resources in Coolify)
5. Set up staging environment (deploy from a different branch)

---

**You're ready! Follow these steps and your app will be live in minutes. Good luck! 🚀**
