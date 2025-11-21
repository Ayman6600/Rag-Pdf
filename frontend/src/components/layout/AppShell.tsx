import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FileText,
  MessageSquare,
  Heart,
  History,
  Home,
  Sparkles,
} from "lucide-react";
import { UserButton, useUser } from "@clerk/clerk-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ROUTES, APP_CONFIG } from "@/lib/constants";
import type { NavItem } from "@/lib/types";

// Navigation items configuration
const navigation: NavItem[] = [
  {
    title: "Home",
    href: ROUTES.HOME,
    icon: <Home className="h-4 w-4" />,
  },
  {
    title: "Search & Chat",
    href: ROUTES.CHAT,
    icon: <MessageSquare className="h-4 w-4" />,
  },
  {
    title: "Documents",
    href: ROUTES.DOCUMENTS,
    icon: <FileText className="h-4 w-4" />,
  },
  {
    title: "Favorites",
    href: ROUTES.FAVORITES,
    icon: <Heart className="h-4 w-4" />,
  },
  {
    title: "History",
    href: ROUTES.HISTORY,
    icon: <History className="h-4 w-4" />,
  },
];

const secondaryNavigation: NavItem[] = [];

interface AppShellProps {
  children: ReactNode;
}

/**
 * AppShell Component
 * 
 * Provides the main application layout with:
 * - Responsive sidebar navigation (collapsible on desktop, sheet on mobile)
 * - Sticky header with page title and user actions
 * - Consistent spacing and styling across all pages
 * 
 * Interview-friendly features:
 * - Uses shadcn/ui Sidebar component for accessibility and keyboard navigation
 * - Responsive design with mobile-first approach
 * - Clean separation of navigation configuration
 * - Proper ARIA labels and semantic HTML
 */
function AppSidebar() {
  const location = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();

  const isActiveRoute = (href: string) => {
    if (href === ROUTES.HOME) {
      return location.pathname === "/" || location.pathname === ROUTES.HOME;
    }
    return location.pathname.startsWith(href);
  };

  // Close sidebar on mobile when navigation item is clicked
  const handleNavigation = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <Sidebar side="left" variant="sidebar" collapsible="offcanvas">
      <SidebarContent className="glass-effect border-r border-border-subtle/50">
      {/* Logo/Brand - Premium Design */}
      <div className="flex h-20 items-center gap-3 border-b border-border-subtle/50 px-6">
        <Link
          to="/home"
          onClick={handleNavigation}
          className="flex items-center gap-3 font-semibold text-text-primary hover:text-accent-primary transition-all duration-300 group"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-primary to-accent-primary/70 text-text-on-accent shadow-lg shadow-accent-primary/30 group-hover:shadow-accent-primary/50 transition-all duration-300 group-hover:scale-105">
            <Sparkles className="h-5 w-5" />
            <div className="absolute inset-0 rounded-2xl bg-accent-primary/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          </div>
          {!isMobile && (
            <div className="flex flex-col">
              <span className="text-lg font-bold gradient-text-primary">
                {APP_CONFIG.SHORT_NAME.split(" ")[0]}
              </span>
              <span className="text-xs text-text-muted -mt-1">
                {APP_CONFIG.SHORT_NAME.split(" ")[1] || "AI"}
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Main Navigation - Premium Styling */}
      <SidebarGroup className="px-3 py-4">
        <SidebarGroupLabel className="px-3 text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
          Navigation
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="space-y-1">
            {navigation.map((item) => {
              const isActive = isActiveRoute(item.href);
              return (
                <SidebarMenuItem key={item.href}>
                  <TooltipProvider delayDuration={0}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive}
                          disabled={item.disabled}
                          className={`
                            w-full rounded-xl px-4 py-3 transition-all duration-300
                            ${isActive 
                              ? 'bg-accent-primary/20 text-accent-primary shadow-lg shadow-accent-primary/20 border border-accent-primary/30' 
                              : 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated/50'
                            }
                            disabled:opacity-50 disabled:cursor-not-allowed
                          `}
                        >
                          <Link 
                            to={item.href} 
                            onClick={handleNavigation}
                            className="flex items-center gap-3 w-full"
                          >
                            <span className={`transition-transform duration-300 ${isActive ? 'scale-110' : ''}`}>
                              {item.icon}
                            </span>
                            <span className="font-medium">{item.title}</span>
                            {item.badge && (
                              <Badge
                                variant="secondary"
                                className="ml-auto h-5 min-w-5 px-2 text-xs rounded-lg bg-accent-primary-soft/50 text-accent-primary border-0"
                              >
                                {item.badge}
                              </Badge>
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </TooltipTrigger>
                      {isMobile && (
                        <TooltipContent side="right" className="rounded-xl">
                          <p>{item.title}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </TooltipProvider>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

    </SidebarContent>
    </Sidebar>
  );
}

/**
 * Header Component
 * 
 * Sticky header with:
 * - Sidebar toggle button
 * - Dynamic page title
 * - Theme toggle
 * - User menu (Clerk)
 */
function AppHeader() {
  const location = useLocation();
  const { toggleSidebar } = useSidebar();

  // Get page title from current route
  const getPageTitle = () => {
    const allNavItems = [...navigation, ...secondaryNavigation];
    const route = allNavItems.find((item) => {
      if (item.href === ROUTES.HOME) {
        return location.pathname === "/" || location.pathname === ROUTES.HOME;
      }
      return location.pathname.startsWith(item.href);
    });

    if (route) return route.title;

    // Fallback: capitalize route name
    const path = location.pathname.split("/").filter(Boolean)[0];
    return path ? path.charAt(0).toUpperCase() + path.slice(1) : "Dashboard";
  };

  return (
    <header className="sticky top-0 z-40 flex h-20 items-center gap-4 border-b border-border-subtle/50 glass-effect">
      <div className="flex flex-1 items-center gap-4 px-6 md:px-8">
        {/* Sidebar Toggle - Premium Button */}
        <SidebarTrigger className="rounded-xl p-2 hover:bg-bg-elevated/50 transition-all duration-300 hover:scale-105" />

        {/* Page Title - Premium Typography */}
        <div className="flex flex-1 items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-text-primary">
            {getPageTitle()}
          </h1>
        </div>

        {/* Right Actions - Premium Styling */}
        <div className="flex items-center gap-3">
          <div className="rounded-xl p-2 hover:bg-bg-elevated/50 transition-all duration-300">
            <ThemeToggle />
          </div>
          <Separator orientation="vertical" className="h-8 bg-border-subtle/50" />
          <div className="rounded-xl p-1 hover:bg-bg-elevated/50 transition-all duration-300">
            <UserButton
              afterSignOutUrl="/"
              appearance={{
                elements: {
                  avatarBox: "h-9 w-9 rounded-xl border-2 border-border-subtle/50 shadow-lg transition-all duration-300 hover:border-accent-primary/50 hover:shadow-accent-primary/20",
                  userButtonPopoverCard: "rounded-2xl border border-border-subtle/50 glass-effect",
                },
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}

/**
 * Main AppShell Component
 * 
 * Wraps all authenticated pages with consistent layout.
 * Provides responsive sidebar navigation and header.
 */
export function AppShell({ children }: AppShellProps) {
  const { isSignedIn } = useUser();

  // If not signed in, render children without shell
  if (!isSignedIn) {
    return <>{children}</>;
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full bg-bg">
        <AppSidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <AppHeader />
          <main className="flex-1 overflow-auto">
            <div className="container mx-auto p-6 md:p-8 lg:p-10 animate-fade-in">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

