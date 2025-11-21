import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ClerkProvider } from "@clerk/clerk-react";
import App from "./App.tsx";
import "./index.css";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const DEV_MODE = import.meta.env.DEV; // Vite's built-in dev mode flag

// Check if key is missing or still placeholder
const isValidKey =
  PUBLISHABLE_KEY &&
  PUBLISHABLE_KEY.trim() !== "" &&
  PUBLISHABLE_KEY !== "YOUR_PUBLISHABLE_KEY_HERE" &&
  PUBLISHABLE_KEY.startsWith("pk_");

// Allow dev mode without Clerk key (for testing UI)
const ALLOW_DEV_WITHOUT_CLERK =
  import.meta.env.VITE_ALLOW_DEV_WITHOUT_CLERK === "true";

if (!isValidKey && !ALLOW_DEV_WITHOUT_CLERK) {
  // Render error page instead of throwing
  const rootElement = document.getElementById("root");
  if (rootElement) {
    rootElement.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 2rem; font-family: system-ui, -apple-system, sans-serif; background: #f3f4f6;">
        <div style="background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); max-width: 600px; width: 100%;">
          <h1 style="color: #dc2626; margin-bottom: 1rem; font-size: 1.5rem;">⚠️ Clerk Authentication Key Required</h1>
          <p style="color: #4b5563; margin-bottom: 1.5rem; line-height: 1.6;">
            The application requires a valid Clerk Publishable Key to function. Please set up your authentication key.
          </p>
          <div style="background: #f9fafb; padding: 1rem; border-radius: 6px; margin-bottom: 1.5rem; border-left: 4px solid #3b82f6;">
            <h2 style="color: #1f2937; font-size: 1rem; margin-bottom: 0.5rem; font-weight: 600;">Quick Setup:</h2>
            <ol style="color: #4b5563; padding-left: 1.5rem; line-height: 1.8;">
              <li>Get your Clerk Publishable Key from: <a href="https://dashboard.clerk.com/last-active?path=api-keys" target="_blank" style="color: #3b82f6; text-decoration: underline;">https://dashboard.clerk.com/last-active?path=api-keys</a></li>
              <li>Select <strong>React</strong> from the framework dropdown</li>
              <li>Copy your <strong>Publishable Key</strong> (starts with pk_test_ or pk_live_)</li>
              <li>Edit <code style="background: #e5e7eb; padding: 0.2rem 0.4rem; border-radius: 4px; font-family: monospace;">frontend/.env.local</code> and set:<br>
                  <code style="background: #e5e7eb; padding: 0.2rem 0.4rem; border-radius: 4px; font-family: monospace; display: block; margin-top: 0.5rem;">VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key_here</code></li>
              <li>Restart the frontend server</li>
            </ol>
          </div>
          <div style="background: #fef3c7; padding: 1rem; border-radius: 6px; margin-bottom: 1.5rem; border-left: 4px solid #f59e0b;">
            <p style="color: #92400e; font-size: 0.875rem; margin-bottom: 0.5rem; font-weight: 600;">💡 Development Mode (Optional):</p>
            <p style="color: #78350f; font-size: 0.875rem; line-height: 1.6; margin-bottom: 0.5rem;">
              To test the UI without Clerk authentication, add this to <code style="background: #fde68a; padding: 0.1rem 0.3rem; border-radius: 3px; font-family: monospace;">frontend/.env.local</code>:
            </p>
            <code style="background: #fde68a; padding: 0.5rem; border-radius: 4px; font-family: monospace; display: block; color: #78350f; word-break: break-all;">
              VITE_ALLOW_DEV_WITHOUT_CLERK=true
            </code>
            <p style="color: #78350f; font-size: 0.75rem; margin-top: 0.5rem; font-style: italic;">
              Note: This will allow the app to run but authentication features won't work.
            </p>
          </div>
          <div style="margin-top: 1.5rem; padding-top: 1.5rem; border-top: 1px solid #e5e7eb;">
            <p style="color: #6b7280; font-size: 0.875rem; margin-bottom: 0.5rem;">Current value:</p>
            <code style="background: #f3f4f6; padding: 0.5rem; border-radius: 4px; font-family: monospace; display: block; color: #dc2626; word-break: break-all;">
              ${PUBLISHABLE_KEY || "Not set"}
            </code>
          </div>
        </div>
      </div>
    `;
  }
} else {
  // Valid Clerk key or dev mode without strict checking
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ClerkProvider
        publishableKey={PUBLISHABLE_KEY || "pk_test_placeholder"}
        afterSignOutUrl="/"
      >
        <App />
      </ClerkProvider>
    </StrictMode>
  );
}
