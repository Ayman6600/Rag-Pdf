# Frontend Not Working - Fix Guide

## Issue Identified

1. **Wrong Port**: The frontend is configured to run on **port 8080**, not 8081 or 5173
2. **Missing Clerk Key**: The Clerk Publishable Key is still set to placeholder value

## Solution

### Step 1: Access the Correct Port

**Use port 8080, not 8081:**
```
✅ Correct: http://localhost:8080
❌ Wrong:   http://localhost:8081
```

### Step 2: Set Up Clerk Authentication

The frontend requires a valid Clerk Publishable Key to work.

1. **Get your Clerk Publishable Key:**
   - Go to: https://dashboard.clerk.com/last-active?path=api-keys
   - Select **React** from the framework dropdown
   - Copy your **Publishable Key** (starts with `pk_test_` or `pk_live_`)

2. **Update `.env.local` file:**
   ```bash
   cd frontend
   nano .env.local
   # or use any text editor
   ```

3. **Replace the placeholder:**
   ```env
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_actual_key_here
   VITE_API_BASE_URL=http://localhost:8000/api
   ```

4. **Restart the frontend server:**
   ```bash
   # Stop the current server (Ctrl+C)
   # Then restart:
   npm run dev
   ```

### Step 3: Verify Frontend is Running

1. **Check if server is running:**
   ```bash
   curl http://localhost:8080
   ```

2. **Open in browser:**
   ```
   http://localhost:8080
   ```

3. **Check browser console:**
   - Press F12 or right-click → Inspect
   - Look for errors in the Console tab
   - If you see "Missing Clerk Publishable Key", update `.env.local` and restart

## Quick Fix Commands

```bash
# 1. Stop current frontend
pkill -f vite

# 2. Navigate to frontend directory
cd /Users/aymanshilledar/Downloads/pdf-rag-retrieval-main/frontend

# 3. Edit .env.local file
nano .env.local
# Add your actual Clerk Publishable Key

# 4. Start frontend
npm run dev

# 5. Open browser to:
# http://localhost:8080
```

## Testing Without Clerk (Development Only)

If you want to test without Clerk temporarily, you can modify `main.tsx` to allow an empty key, but **this is not recommended for production**.

However, the app is designed to work with Clerk authentication, so you'll need to:
1. Sign up for a free Clerk account: https://clerk.com
2. Get your Publishable Key
3. Add it to `.env.local`

## Current Server Status

- **Backend**: Running on http://localhost:8000 ✅
- **Frontend**: Running on http://localhost:8080 ✅
- **Clerk Key**: Needs to be configured ⚠️

## Need Help?

1. Check browser console for specific errors
2. Check terminal where `npm run dev` is running for build errors
3. Verify `.env.local` file exists and has the correct key
4. Make sure you restarted the dev server after changing `.env.local`

