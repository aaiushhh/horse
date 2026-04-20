# Cloud Deployment Guide (Vercel & Render)

This guide provides step-by-step instructions for deploying the EquiWatch Horse Management System to Vercel (Frontend) and Render (Backend + Database).

The architecture assumes:
1. **Frontend**: Hosted on Vercel for fast, edge-cached React delivery.
2. **Backend**: Hosted on Render as a Web Service running FastAPI.
3. **Database**: Hosted on MongoDB Atlas or Render's PostgreSQL (Note: Since we use Motor/MongoDB, a free MongoDB Atlas cluster is highly recommended, or a self-hosted MongoDB instance).

---

## 🏗️ 1. Repository Setup

The project uses a monorepo structure where both `frontend` and `backend` directories live in the same Git repository (`aaiushhh/horse-survival`).

1. Ensure all changes are committed and pushed to your GitHub repository:
   ```bash
   git add .
   git commit -m "Deploy readiness"
   git push origin main
   ```

---

## 🗄️ 2. Database Hosting (MongoDB Atlas)

Since we are deploying to the cloud, local MongoDB won't work. We need a cloud database.

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create an account.
2. Create a **Free Shared Cluster** (M0).
3. Under **Database Access**, create a user with a strong password.
4. Under **Network Access**, allow IP access from anywhere (`0.0.0.0/0`) since Render's IPs fluctuate.
5. Click **Connect** -> **Connect your application** and copy the Connection String.
   - It will look like: `mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

---

## 🚀 3. Backend Deployment (Render)

We will deploy the FastAPI backend to Render as a Web Service.

1. Create an account on [Render](https://render.com/).
2. Click **New +** and select **Web Service**.
3. Connect your GitHub account and select the `horse-survival` repository.
4. Configure the Web Service:
   - **Name**: `equiwatch-backend`
   - **Root Directory**: `backend`
   - **Environment**: `Python`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Scroll down to **Environment Variables** and add:
   - `MONGO_URI`: *Your MongoDB Atlas connection string from Step 2*
   - `DB_NAME`: `horse_app`
   - `SECRET_KEY`: *Generate a secure random string (e.g., via `openssl rand -hex 32`)*
   - `ALGORITHM`: `HS256`
   - `ACCESS_TOKEN_EXPIRE_MINUTES`: `1440`
   - `CORS_ORIGINS`: `*` *(For now, set to wildcard. We will secure this in Step 5).*
6. Click **Create Web Service**.
7. Wait for the build and deployment to finish. 
8. **Save the Render Web Service URL** (e.g., `https://equiwatch-backend.onrender.com`).

---

## 🌐 4. Frontend Deployment (Vercel)

We will deploy the React (Vite) frontend to Vercel.

1. Create an account on [Vercel](https://vercel.com/) (Sign up with GitHub).
2. Click **Add New** -> **Project**.
3. Import the `horse-survival` repository.
4. In the configuration screen:
   - **Project Name**: `equiwatch-client`
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click "Edit" and select `/frontend`.
5. Open the **Environment Variables** section and add:
   - `VITE_API_URL`: *Your Render backend URL from Step 3 (e.g., `https://equiwatch-backend.onrender.com`)*
6. Click **Deploy**.
7. Wait for Vercel to build and assign a production URL.
8. **Save the Vercel Production URL** (e.g., `https://equiwatch-client.vercel.app`).

---

## 🔐 5. Final Security Lockdown

Now that both services are up, we need to secure the backend CORS policy to only accept requests from your Vercel frontend.

1. Go back to your [Render Dashboard](https://dashboard.render.com/).
2. Select your `equiwatch-backend` service.
3. Navigate to **Environment**.
4. Edit the `CORS_ORIGINS` variable.
5. Change it from `*` to your exact Vercel URL (e.g., `https://equiwatch-client.vercel.app`). **Do not include a trailing slash.**
6. Save the changes. Render will automatically redeploy the backend with the new security configuration.

---

## 🎉 Verification

1. Open your Vercel frontend URL in a browser.
2. Sign up for a new account (this verifies the database connection).
3. Log in.
4. Navigate to the Research tab and wait for visual data to load (this verifies the AI model processing and successful initialization).

**Deployment Complete!**
