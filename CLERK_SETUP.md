# Clerk Authentication Setup Guide

This project uses [Clerk](https://clerk.com/) for authentication following the official React (Vite) integration pattern.

## Quick Reference

- **Official Docs:** https://clerk.com/docs/quickstarts/react
- **API Keys:** https://dashboard.clerk.com/last-active?path=api-keys

## Setup Steps

### 1. Get Your Clerk Publishable Key

1. Sign up or log in to [Clerk Dashboard](https://dashboard.clerk.com/)
2. Navigate to [API Keys](https://dashboard.clerk.com/last-active?path=api-keys)
3. Select **React** from the framework dropdown
4. Copy your **Publishable Key**

### 2. Configure Environment Variable

Create a `.env.local` file in the `frontend/` directory (or update the existing one):

```bash
VITE_CLERK_PUBLISHABLE_KEY=your_publishable_key_here
VITE_API_BASE_URL=http://localhost:8000/api
```

**Important:**
- Use `.env.local` for local development (preferred over `.env`)
- The `VITE_` prefix is **required** for Vite to expose variables to client-side code
- Never commit `.env.local` to version control (it's already in `.gitignore`)

### 3. Project Structure

The Clerk integration follows the official pattern:

**`frontend/src/main.tsx`** - Wraps the app with `<ClerkProvider>`
```typescript
import { ClerkProvider } from "@clerk/clerk-react";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error("Missing Clerk Publishable Key");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      <App />
    </ClerkProvider>
  </StrictMode>
);
```

**`frontend/src/App.tsx`** - Uses Clerk components for authentication
```typescript
import { SignedIn, SignedOut } from "@clerk/clerk-react";

// Protected routes use <SignedIn> and <SignedOut>
```

## Key Features

### Clerk Components Used

1. **`<ClerkProvider>`** - Wraps the entire app in `main.tsx`
   - Uses `publishableKey` prop (not `frontendApi`)
   - Sets `afterSignOutUrl="/"` for redirect after sign out

2. **`<SignedIn>`** - Shows content only to authenticated users
   - Used in protected routes and conditional rendering

3. **`<SignedOut>`** - Shows content only to unauthenticated users
   - Used for landing page and public routes

4. **`<UserButton>`** - Displays user menu in header
   - Includes profile, account settings, and sign out options

5. **`useUser()`** - Hook for accessing user data
   - Used in components to check authentication status

### Authentication Flow

1. **Unauthenticated users:**
   - See landing page
   - Can access `/sign-in` and `/sign-up` routes
   - Redirected to landing page if trying to access protected routes

2. **Authenticated users:**
   - See full application dashboard
   - Can access all protected routes
   - See `<UserButton>` in header for account management
   - Redirected to dashboard after sign in

### Protected Routes

Protected routes use the `ProtectedRoute` component:

```typescript
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SignedIn>{children}</SignedIn>
      <SignedOut>
        <Navigate to="/" replace />
      </SignedOut>
    </>
  );
}
```

Protected routes include:
- `/home` - Dashboard
- `/documents` - Document management
- `/upload` - PDF upload
- `/document/:documentId` - Document details
- `/favorites` - Favorite documents
- `/history` - Search history
- `/chat` - AI chat interface
- `/search` - Search results

## Verification Checklist

✅ `<ClerkProvider>` is in `main.tsx` (not in `App.tsx`)  
✅ Uses `publishableKey` prop (not `frontendApi`)  
✅ Environment variable is `VITE_CLERK_PUBLISHABLE_KEY`  
✅ `.env.local` file exists (preferred over `.env`)  
✅ `.env.local` is in `.gitignore`  
✅ Error thrown if publishable key is missing  
✅ `afterSignOutUrl` prop is set  

## Troubleshooting

### "Missing Clerk Publishable Key" Error

**Solution:** Add `VITE_CLERK_PUBLISHABLE_KEY` to `.env.local` file

1. Create `frontend/.env.local` if it doesn't exist
2. Add: `VITE_CLERK_PUBLISHABLE_KEY=your_key_here`
3. Restart the development server (`npm run dev`)

### Clerk Components Not Working

**Solution:** Ensure `<ClerkProvider>` wraps your app in `main.tsx`

- Check that `ClerkProvider` is imported from `@clerk/clerk-react`
- Verify `publishableKey` prop is set correctly
- Make sure you're using the React publishable key (not backend secret key)

### Authentication Not Persisting

**Solution:** Check your Clerk Dashboard settings

1. Ensure your application URL is configured in Clerk Dashboard
2. Check that `afterSignOutUrl` matches your routing setup
3. Verify cookies/localStorage are enabled in your browser

## Additional Resources

- [Clerk React Documentation](https://clerk.com/docs/references/react/overview)
- [Clerk Authentication Components](https://clerk.com/docs/references/react/components)
- [Clerk Hooks Reference](https://clerk.com/docs/references/react/hooks)

