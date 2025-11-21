# Frontend Structure Proposal

## Proposed `src/` Folder Structure

```
src/
├── app/                          # App-level configuration & providers
│   ├── providers.tsx            # All context providers (QueryClient, Theme, etc.)
│   └── router.tsx                # Route definitions (optional, or keep in App.tsx)
│
├── components/
│   ├── ui/                       # shadcn/ui primitives (keep as-is)
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   └── ...
│   │
│   ├── layout/                   # Layout components
│   │   ├── AppShell.tsx          # Main app shell (sidebar + header)
│   │   ├── Sidebar.tsx           # Sidebar component
│   │   ├── Header.tsx             # Top header bar
│   │   ├── Navigation.tsx         # Navigation menu items
│   │   └── MobileNav.tsx          # Mobile navigation sheet
│   │
│   ├── chat/                     # Chat/RAG-specific components
│   │   ├── ChatInterface.tsx      # Main chat UI
│   │   ├── MessageList.tsx       # Message rendering
│   │   ├── MessageBubble.tsx     # Individual message
│   │   ├── SourceCitations.tsx   # Source document chips/badges
│   │   ├── ChatInput.tsx          # Input area with send button
│   │   ├── ExamplePrompts.tsx     # Empty state example prompts
│   │   └── TypingIndicator.tsx    # Loading state for assistant
│   │
│   ├── documents/                # Document management components
│   │   ├── DocumentList.tsx      # List/grid of documents
│   │   ├── DocumentCard.tsx       # Individual document card
│   │   ├── DocumentTable.tsx      # Table view of documents
│   │   ├── DocumentUpload.tsx     # Upload component
│   │   ├── DocumentStatusBadge.tsx # Status indicator
│   │   └── DocumentActions.tsx    # Row actions menu
│   │
│   ├── pdf-viewer/               # PDF viewer components
│   │   ├── PDFViewer.tsx          # Main viewer wrapper
│   │   ├── PDFToolbar.tsx         # Viewer controls
│   │   ├── PDFThumbnails.tsx      # Thumbnail sidebar
│   │   └── PDFPage.tsx            # Individual page renderer
│   │
│   ├── search/                   # Search components
│   │   ├── SearchBar.tsx          # Global search input
│   │   ├── SearchFilters.tsx      # Filter sidebar
│   │   └── SearchResults.tsx      # Results display
│   │
│   └── shared/                   # Shared/reusable components
│       ├── EmptyState.tsx         # Generic empty state
│       ├── LoadingState.tsx       # Generic loading skeleton
│       ├── ErrorState.tsx         # Generic error display
│       ├── StatusIndicator.tsx    # System status badge
│       └── AnalyticsCard.tsx      # Dashboard stat cards
│
├── pages/                        # Page components (route-level)
│   ├── Home.tsx                   # Landing/dashboard for logged-in users
│   ├── Documents.tsx              # Documents list page
│   ├── Chat.tsx                   # RAG chat playground
│   ├── PDFViewer.tsx              # PDF viewer page
│   ├── Favorites.tsx              # Favorites page
│   ├── History.tsx                # Search history page
│   ├── Settings.tsx               # Settings page
│   ├── Landing.tsx                # Public landing (signed out)
│   ├── SignIn.tsx                 # Clerk sign-in
│   ├── SignUp.tsx                 # Clerk sign-up
│   └── NotFound.tsx               # 404 page
│
├── hooks/                        # Custom React hooks
│   ├── api/                       # API-related hooks
│   │   ├── useDocuments.ts
│   │   ├── useChat.ts
│   │   ├── useSearch.ts
│   │   ├── useFavorites.ts
│   │   └── useHistory.ts
│   │
│   ├── ui/                        # UI-related hooks
│   │   ├── use-mobile.tsx         # (existing)
│   │   ├── use-toast.ts           # (existing)
│   │   └── use-theme.ts           # Theme management
│   │
│   └── utils/                     # Utility hooks
│       ├── useDebounce.ts
│       └── useLocalStorage.ts
│
├── lib/                          # Utilities & services
│   ├── api.ts                     # API service (existing, keep)
│   ├── utils.ts                   # General utilities (existing)
│   ├── constants.ts               # App constants (routes, config)
│   └── types.ts                   # Shared TypeScript types/interfaces
│
├── styles/                       # Global styles
│   └── globals.css                # (or keep index.css)
│
├── App.tsx                       # Main app component with routing
├── main.tsx                      # Entry point
└── vite-env.d.ts                 # Vite types
```

## Why This Structure?

### 1. **Scalability**
- Feature-based organization (`chat/`, `documents/`, `pdf-viewer/`) makes it easy to find and modify related code
- Clear separation between UI primitives (`ui/`), layout (`layout/`), and feature components
- Hooks organized by domain (api, ui, utils) for easy discovery

### 2. **Interview-Friendly**
- Demonstrates understanding of component composition and separation of concerns
- Shows ability to structure a codebase for a team
- Clear naming conventions and logical grouping
- Reusable components (`shared/`) show DRY principles

### 3. **Maintainability**
- Easy to locate components by feature
- Shared components prevent duplication
- Type definitions centralized in `lib/types.ts`
- Constants centralized for easy configuration changes

### 4. **Developer Experience**
- Intuitive folder names that match user-facing features
- Clear boundaries between pages, components, and utilities
- Easy to onboard new developers

## High-Level UI Architecture

### Design System Foundation
- **Colors**: HSL-based theme system with CSS variables (already in place)
- **Typography**: Inter font family with clear hierarchy
- **Spacing**: Consistent 4px base unit (Tailwind default)
- **Border Radius**: 0.75rem base (`--radius`)
- **Shadows**: Three-tier system (sm, md, lg) with theme-aware opacity

### Layout Architecture
1. **AppShell** (root layout)
   - Fixed sidebar (desktop) / Sheet (mobile)
   - Sticky header with page title and user menu
   - Main content area with consistent padding

2. **Page Components**
   - Wrap feature-specific components
   - Handle page-level data fetching
   - Provide page context to child components

3. **Feature Components**
   - Self-contained, reusable
   - Accept props for configuration
   - Handle their own loading/error states

### State Management
- **React Query** for server state (documents, chat, search)
- **React Router** for navigation state
- **Local state** (useState) for UI-only state
- **Clerk** for authentication state

### Responsive Strategy
- Mobile-first approach
- Breakpoints: `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`
- Sidebar collapses to Sheet on mobile
- Tables become cards on mobile
- Touch-friendly targets (min 44x44px)

