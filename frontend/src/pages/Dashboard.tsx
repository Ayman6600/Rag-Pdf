import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import { ROUTES } from "@/lib/constants";
import {
  FileText,
  Upload,
  MessageSquare,
  Heart,
  History,
  BarChart3,
  Search,
  Plus,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiService, Document } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { EnhancedSearchBar } from "@/components/EnhancedSearchBar";

export default function Dashboard() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { isSignedIn } = useUser();
  const { toast } = useToast();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [recentSearches, setRecentSearches] = useState<any[]>([]);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);

      // Only load user documents if signed in
      if (isSignedIn) {
        try {
      const token = await getToken();
          if (token) {
            const userDocs = await apiService.getUserDocuments(token);
      setDocuments(userDocs.slice(0, 3)); // Show only first 3
          } else {
            // If no token, try to get all documents as fallback
            const allDocs = await apiService.getDocuments();
            setDocuments(allDocs.results.slice(0, 3));
          }
        } catch (docError: any) {
          console.error("Error loading user documents:", docError);
          // If authentication error (401), try to get all documents as fallback
          // Otherwise, if it's a different error, still try fallback
          if (docError?.status === 401 || docError?.message?.includes("Authentication")) {
            // User not authenticated or token invalid, try public documents
            try {
              const allDocs = await apiService.getDocuments();
              setDocuments(allDocs.results.slice(0, 3));
            } catch (fallbackError) {
              console.error("Error loading documents (fallback):", fallbackError);
              setDocuments([]);
            }
          } else {
            // Other errors, try fallback anyway
            try {
              const allDocs = await apiService.getDocuments();
              setDocuments(allDocs.results.slice(0, 3));
            } catch (fallbackError) {
              console.error("Error loading documents (fallback):", fallbackError);
              setDocuments([]);
            }
          }
        }
      } else {
        // If not signed in, try to get all documents
        try {
          const allDocs = await apiService.getDocuments();
          setDocuments(allDocs.results.slice(0, 3));
        } catch (error) {
          console.error("Error loading documents:", error);
          setDocuments([]);
        }
      }

      // Load recent searches
      if (isSignedIn) {
        try {
          const token = await getToken();
          if (token) {
            const searchHistory = await apiService.getSearchHistory(token);
            const formattedSearches = searchHistory.slice(0, 3).map((item) => ({
              id: item.id,
              query: item.query || item.search_query || 'Unknown query',
              date: formatTimeAgo(item.created_at),
            }));
            setRecentSearches(formattedSearches);
          }
        } catch (searchError: any) {
          console.error("Error loading search history:", searchError);
          // Don't show error for expected auth errors
          if (searchError?.status !== 401) {
            setRecentSearches([]);
          }
        }

        // Load recent chats
        try {
          const token = await getToken();
          if (token) {
            const conversations = await apiService.listConversations(token);
            const formattedChats = conversations.slice(0, 3).map((conv) => ({
              id: conv.id,
              title: conv.title || "Untitled Conversation",
              date: formatTimeAgo(conv.updated_at),
            }));
            setRecentChats(formattedChats);
          }
        } catch (chatError: any) {
          console.error("Error loading conversations:", chatError);
          // Don't show error for expected auth errors
          if (chatError?.status !== 401) {
            setRecentChats([]);
          }
        }
      } else {
        setRecentSearches([]);
        setRecentChats([]);
      }
    } catch (error) {
      console.error("Error loading dashboard data:", error);
      // Don't show toast for expected errors (like no documents)
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      if (!errorMessage.includes("401") && !errorMessage.includes("Authentication")) {
      toast({
        title: "Error",
        description: "Failed to load dashboard data. Please try again.",
        variant: "destructive",
      });
      }
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, getToken, toast]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleSearch = (query: string, hybrid: boolean, rerank: boolean) => {
    if (query.trim()) {
      navigate(
        `/search?q=${encodeURIComponent(query)}&hybrid=${hybrid}&rerank=${rerank}`
      );
    }
  };

  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffInSeconds < 60) {
      return "Just now";
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
    } else if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days} ${days === 1 ? 'day' : 'days'} ago`;
    } else {
      return date.toLocaleDateString();
    }
  };

  return (
    <div className="space-y-10 animate-fade-in">
      {/* Welcome section - Premium Hero */}
      <div className="space-y-3 animate-slide-up">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight gradient-text">
          Welcome back!
        </h1>
        <p className="text-lg text-text-secondary max-w-2xl">
          Ask questions about your documents, discover insights, and manage your
          knowledge base with AI-powered intelligence.
        </p>
      </div>

      {/* Search section - Premium Glass Card */}
      <Card className="premium-card-hover border-accent-primary/20 shadow-glow-primary/20">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-text-primary flex items-center gap-2">
            <Search className="h-5 w-5 text-accent-primary" />
            Search Your Documents
          </CardTitle>
          <CardDescription className="text-text-secondary">
            Ask questions or search across all your uploaded documents with semantic AI
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EnhancedSearchBar
            onSearch={handleSearch}
            placeholder="Ask anything about your documents..."
          />
        </CardContent>
      </Card>

      {/* Quick actions - Premium Action Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card
          className="premium-card-hover cursor-pointer group border-accent-primary/10 hover:border-accent-primary/30"
          onClick={() => navigate(ROUTES.UPLOAD)}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-semibold text-text-primary">
              Upload Document
            </CardTitle>
            <div className="rounded-xl bg-accent-primary/20 p-2.5 group-hover:bg-accent-primary/30 transition-all duration-300 group-hover:scale-110">
              <Upload className="h-5 w-5 text-accent-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold gradient-text-primary mb-1">PDF</div>
            <p className="text-sm text-text-secondary">Add new documents</p>
          </CardContent>
        </Card>

        <Card
          className="premium-card-hover cursor-pointer group border-accent-secondary/10 hover:border-accent-secondary/30"
          onClick={() => navigate(ROUTES.CHAT)}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-semibold text-text-primary">Chat</CardTitle>
            <div className="rounded-xl bg-accent-secondary/20 p-2.5 group-hover:bg-accent-secondary/30 transition-all duration-300 group-hover:scale-110">
              <MessageSquare className="h-5 w-5 text-accent-secondary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold gradient-text mb-1">AI</div>
            <p className="text-sm text-text-secondary">Conversational search</p>
          </CardContent>
        </Card>

        <Card
          className="premium-card-hover cursor-pointer group border-accent-glow/10 hover:border-accent-glow/30"
          onClick={() => navigate(ROUTES.FAVORITES)}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-semibold text-text-primary">Favorites</CardTitle>
            <div className="rounded-xl bg-accent-glow/20 p-2.5 group-hover:bg-accent-glow/30 transition-all duration-300 group-hover:scale-110">
              <Heart className="h-5 w-5 text-accent-glow fill-accent-glow/50" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-accent-glow mb-1">★</div>
            <p className="text-sm text-text-secondary">Saved documents</p>
          </CardContent>
        </Card>

        <Card
          className="premium-card-hover cursor-pointer group border-warning/10 hover:border-warning/30"
          onClick={() => navigate(ROUTES.HISTORY)}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-semibold text-text-primary">History</CardTitle>
            <div className="rounded-xl bg-warning/20 p-2.5 group-hover:bg-warning/30 transition-all duration-300 group-hover:scale-110">
              <History className="h-5 w-5 text-warning" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-warning mb-1">⏱</div>
            <p className="text-sm text-text-secondary">Recent activity</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent documents - Premium Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="premium-card border-accent-primary/10">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-text-primary flex items-center gap-2">
                <FileText className="h-5 w-5 text-accent-primary" />
                Recent Documents
              </CardTitle>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => navigate(ROUTES.DOCUMENTS)}
                className="rounded-xl hover:bg-bg-elevated/50 text-text-secondary hover:text-accent-primary transition-all duration-300"
              >
                View all
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
            <CardDescription className="text-text-secondary">
              Your most recently uploaded documents
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-10 w-10 border-3 border-accent-primary border-t-transparent"></div>
              </div>
            ) : documents.length > 0 ? (
              <div className="space-y-3">
                {documents.map((doc, index) => (
                  <div
                    key={doc.id}
                    className="flex items-center gap-4 p-4 rounded-xl border border-border-subtle/50 bg-bg-elevated/30 hover:bg-bg-elevated/50 hover:border-accent-primary/30 cursor-pointer transition-all duration-300 hover-lift group"
                    onClick={() => navigate(`/document/${doc.id}`)}
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="rounded-xl bg-accent-primary/20 p-3 group-hover:bg-accent-primary/30 transition-all duration-300 group-hover:scale-110">
                      <FileText className="h-5 w-5 text-accent-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-text-primary truncate">
                        {doc.title || doc.filename}
                      </p>
                      <p className="text-xs text-text-muted truncate">
                        {doc.filename}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-text-muted group-hover:text-accent-primary group-hover:translate-x-1 transition-all duration-300" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="rounded-2xl bg-accent-primary/10 p-6 mb-4">
                  <FileText className="h-16 w-16 text-accent-primary/50" />
                </div>
                <h3 className="font-semibold text-text-primary mb-2 text-lg">No documents yet</h3>
                <p className="text-sm text-text-secondary mb-6 max-w-sm">
                  Upload your first document to get started with AI-powered document search
                </p>
                <Button 
                  onClick={() => navigate(ROUTES.UPLOAD)}
                  className="btn-premium bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent rounded-xl"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Document
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent activity - Premium Cards */}
        <div className="space-y-6">
          <Card className="premium-card border-accent-secondary/10">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-bold text-text-primary flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-accent-secondary" />
                Recent Chats
              </CardTitle>
              <CardDescription className="text-text-secondary">Your recent conversations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentChats.length > 0 ? (
                  recentChats.map((chat, index) => (
                  <div
                    key={chat.id}
                      className="flex items-center gap-4 p-4 rounded-xl border border-border-subtle/50 bg-bg-elevated/30 hover:bg-bg-elevated/50 hover:border-accent-secondary/30 cursor-pointer transition-all duration-300 hover-lift group"
                      onClick={() => navigate(ROUTES.CHAT)}
                      style={{ animationDelay: `${index * 100}ms` }}
                  >
                      <div className="rounded-xl bg-accent-secondary/20 p-3 group-hover:bg-accent-secondary/30 transition-all duration-300 group-hover:scale-110">
                        <MessageSquare className="h-5 w-5 text-accent-secondary" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-text-primary truncate">
                        {chat.title}
                      </p>
                        <p className="text-xs text-text-muted">
                        {chat.date}
                      </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-text-muted group-hover:text-accent-secondary group-hover:translate-x-1 transition-all duration-300" />
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <p className="text-sm text-text-muted">No recent chats</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(ROUTES.CHAT)}
                      className="mt-2 rounded-xl"
                    >
                      Start a conversation
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="premium-card border-accent-glow/10">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-bold text-text-primary flex items-center gap-2">
                <Search className="h-5 w-5 text-accent-glow" />
                Recent Searches
              </CardTitle>
              <CardDescription className="text-text-secondary">Your recent search queries</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {recentSearches.length > 0 ? (
                  recentSearches.map((search, index) => (
                  <div
                    key={search.id}
                      className="flex items-center gap-4 p-4 rounded-xl border border-border-subtle/50 bg-bg-elevated/30 hover:bg-bg-elevated/50 hover:border-accent-glow/30 cursor-pointer transition-all duration-300 hover-lift group"
                      onClick={() => navigate(`/search?q=${encodeURIComponent(search.query)}`)}
                      style={{ animationDelay: `${index * 100}ms` }}
                  >
                      <div className="rounded-xl bg-accent-glow/20 p-3 group-hover:bg-accent-glow/30 transition-all duration-300 group-hover:scale-110">
                        <Search className="h-5 w-5 text-accent-glow" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-text-primary truncate">
                        {search.query}
                      </p>
                        <p className="text-xs text-text-muted">
                        {search.date}
                      </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-text-muted group-hover:text-accent-glow group-hover:translate-x-1 transition-all duration-300" />
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <p className="text-sm text-text-muted">No recent searches</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(ROUTES.SEARCH)}
                      className="mt-2 rounded-xl"
                    >
                      Start searching
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
