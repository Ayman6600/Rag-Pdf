import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FileText,
  Upload,
  MessageSquare,
  History,
  Heart,
  Settings,
  Menu,
  X,
  Home,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserButton, useUser } from "@clerk/clerk-react";
import { cn } from "@/lib/utils";

interface NavItem {
  title: string;
  href: string;
  icon: React.ReactNode;
  disabled?: boolean;
}

const navigation: NavItem[] = [
  {
    title: "Home",
    href: "/home",
    icon: <Home className="h-5 w-5" />,
  },
  {
    title: "Documents",
    href: "/",
    icon: <FileText className="h-5 w-5" />,
  },
  {
    title: "Upload",
    href: "/upload",
    icon: <Upload className="h-5 w-5" />,
  },
  {
    title: "Chat",
    href: "/chat",
    icon: <MessageSquare className="h-5 w-5" />,
  },
  {
    title: "History",
    href: "/history",
    icon: <History className="h-5 w-5" />,
  },
  {
    title: "Favorites",
    href: "/favorites",
    icon: <Heart className="h-5 w-5" />,
  },
];

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { isSignedIn } = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Close mobile menu when location changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  // Handle responsive sidebar
  useEffect(() => {
    const handleResize = () => {
      setIsSidebarOpen(window.innerWidth >= 1024);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  if (!isSignedIn) {
    return <>{children}</>;
  }

  const isActiveRoute = (href: string) => {
    if (href === "/") {
      return location.pathname === "/" || location.pathname === "/home";
    }
    return location.pathname.startsWith(href);
  };

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Mobile menu trigger */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="fixed top-4 left-4 z-50 lg:hidden"
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <div className="flex h-full flex-col">
            <div className="border-b p-4">
              <Link to="/" className="flex items-center gap-2 font-semibold">
                <FileText className="h-6 w-6 text-primary" />
                <span className="text-lg">RAG Retrieval</span>
              </Link>
            </div>
            <nav className="flex-1 overflow-auto py-2">
              <div className="space-y-1 px-2">
                {navigation.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                      isActiveRoute(item.href)
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {item.icon}
                    {item.title}
                  </Link>
                ))}
              </div>
            </nav>
          </div>
        </SheetContent>
      </Sheet>

      {/* Desktop sidebar */}
      {isSidebarOpen && (
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-card lg:flex">
          <div className="border-b p-4">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <FileText className="h-6 w-6 text-primary" />
              <span className="text-lg">RAG Retrieval</span>
            </Link>
          </div>
          <nav className="flex-1 overflow-auto py-2">
            <div className="space-y-1 px-2">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground",
                    isActiveRoute(item.href)
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {item.icon}
                  {item.title}
                </Link>
              ))}
            </div>
          </nav>
        </aside>
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col lg:ml-64">
        {/* Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-card px-4">
          <div className="flex flex-1 items-center justify-between">
            <div className="flex items-center gap-2">
              {!isSidebarOpen && (
                <Button
                  variant="outline"
                  size="icon"
                  className="lg:hidden"
                  onClick={() => setIsMobileMenuOpen(true)}
                >
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle navigation menu</span>
                </Button>
              )}
              <h1 className="text-lg font-semibold capitalize">
                {navigation.find((item) => isActiveRoute(item.href))?.title ||
                  "Dashboard"}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <UserButton afterSignOutUrl="/" />
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
