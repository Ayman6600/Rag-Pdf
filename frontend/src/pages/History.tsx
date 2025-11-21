import { useState, useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageSquare, Search, Trash2, FileText, Clock, History as HistoryIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiService, Conversation, ChatMessage, SearchHistoryItem, QueryHistoryItem } from "@/lib/api";
import { PDFModal } from "@/components/PDFModal";
import { ROUTES } from "@/lib/constants";

export default function History() {
  const { getToken, isSignedIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Chat conversations state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingConversations, setLoadingConversations] = useState<boolean>(true);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [conversationMessages, setConversationMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  
  // Search and query history state
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [queryHistory, setQueryHistory] = useState<QueryHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"chat" | "search" | "query">("chat");

  // Citation modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalDocId, setModalDocId] = useState<string>("");
  const [modalDocTitle, setModalDocTitle] = useState<string>("Document");
  const [modalInitialPage, setModalInitialPage] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (isSignedIn) {
    loadConversations();
      loadSearchHistory();
      loadQueryHistory();
    }
  }, [isSignedIn]);

  const loadConversations = async () => {
    try {
      setLoadingConversations(true);
      const token = await getToken();
      if (!token || !isSignedIn) {
        setConversations([]);
        return;
      }
      const convs = await apiService.listConversations(token);
      setConversations(convs);
      // Auto-select the most recent conversation
      if (convs.length > 0 && activeTab === "chat") {
        selectConversation(convs[0].id);
      }
    } catch (error: any) {
      console.error('Error loading conversations:', error);
      if (error?.status !== 401) {
      toast({ title: "Error", description: "Failed to load conversations.", variant: "destructive" });
      }
      setConversations([]);
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadSearchHistory = async () => {
    try {
      setLoadingHistory(true);
      const token = await getToken();
      if (!token || !isSignedIn) {
        setSearchHistory([]);
        return;
      }
      const history = await apiService.getSearchHistory(token);
      setSearchHistory(history || []);
    } catch (error: any) {
      console.error('Error loading search history:', error);
      if (error?.status !== 401) {
        toast({ title: "Error", description: "Failed to load search history.", variant: "destructive" });
      }
      setSearchHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadQueryHistory = async () => {
    try {
      const token = await getToken();
      if (!token || !isSignedIn) {
        setQueryHistory([]);
        return;
      }
      const history = await apiService.getQueryHistory(token);
      setQueryHistory(history || []);
    } catch (error: any) {
      console.error('Error loading query history:', error);
      if (error?.status !== 401) {
        toast({ title: "Error", description: "Failed to load query history.", variant: "destructive" });
      }
      setQueryHistory([]);
    }
  };

  const selectConversation = async (convId: string) => {
    try {
      setSelectedConversationId(convId);
      setLoadingMessages(true);
      const token = await getToken();
      if (!token) return;
      const msgs = await apiService.getConversationMessages(convId, token);
      setConversationMessages(msgs);
    } catch (error: any) {
      console.error('Error loading conversation messages:', error);
      if (error?.status !== 401) {
      toast({ title: "Error", description: "Failed to load messages.", variant: "destructive" });
      }
      setConversationMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      const token = await getToken();
      if (!token) return;
      await apiService.deleteConversation(convId, token);
      setConversations(prev => prev.filter(c => c.id !== convId));
      if (selectedConversationId === convId) {
        setSelectedConversationId(null);
        setConversationMessages([]);
      }
      toast({ title: "Success", description: "Conversation deleted successfully." });
    } catch (error: any) {
      console.error('Error deleting conversation:', error);
      toast({ title: "Error", description: "Failed to delete conversation.", variant: "destructive" });
    }
  };

  const handleDeleteSearchHistory = async (historyId: number) => {
    try {
      const token = await getToken();
      if (!token) return;
      await apiService.deleteSearchHistoryItem(historyId, token);
      setSearchHistory(prev => prev.filter(h => h.id !== historyId));
      toast({ title: "Success", description: "Search history item deleted." });
    } catch (error: any) {
      console.error('Error deleting search history:', error);
      toast({ title: "Error", description: "Failed to delete search history.", variant: "destructive" });
    }
  };

  const openCitationModal = (sourceIndex: number) => {
    const assistantMsgs = conversationMessages.filter(m => m.role === 'assistant' && Array.isArray(m.citations) && m.citations.length > 0);
    const lastAssistant = assistantMsgs[assistantMsgs.length - 1];
    const src = lastAssistant?.citations?.[sourceIndex];
    if (!src) return;
    setModalDocId(src.document_id);
    setModalDocTitle('Document');
    setModalInitialPage(src.page);
    setIsModalOpen(true);
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-bg animate-fade-in">
        <div className="container mx-auto px-4 py-12 text-center">
          <div className="rounded-2xl bg-accent-primary/10 p-8 w-fit mx-auto mb-6">
            <HistoryIcon className="h-16 w-16 text-accent-primary" />
          </div>
          <h1 className="text-3xl font-bold text-text-primary mb-4">Sign In Required</h1>
          <p className="text-text-secondary mb-6">Please sign in to view your history.</p>
          <Button onClick={() => navigate(ROUTES.SIGN_IN)} className="btn-premium">
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg animate-fade-in">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 rounded-2xl bg-accent-glow/20">
              <HistoryIcon className="h-6 w-6 text-accent-glow fill-accent-glow" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-text-primary">History</h1>
          </div>
          <p className="text-text-secondary">View your chat conversations, searches, and queries</p>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "chat" | "search" | "query")} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 premium-card border-accent-primary/10">
            <TabsTrigger value="chat" className="rounded-xl data-[state=active]:bg-accent-primary/20">
              <MessageSquare className="h-4 w-4 mr-2" />
              Chat Conversations
            </TabsTrigger>
            <TabsTrigger value="search" className="rounded-xl data-[state=active]:bg-accent-primary/20">
              <Search className="h-4 w-4 mr-2" />
              Search History
            </TabsTrigger>
            <TabsTrigger value="query" className="rounded-xl data-[state=active]:bg-accent-primary/20">
              <FileText className="h-4 w-4 mr-2" />
              Query History
            </TabsTrigger>
          </TabsList>

          {/* Chat Conversations Tab */}
          <TabsContent value="chat" className="space-y-6">
        {loadingConversations ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-3 border-accent-primary border-t-transparent mx-auto mb-4"></div>
                <p className="text-text-secondary">Loading conversations...</p>
          </div>
        ) : conversations.length === 0 ? (
              <Card className="premium-card border-accent-primary/10">
                <CardContent className="py-12 text-center">
                  <div className="rounded-2xl bg-accent-primary/10 p-6 w-fit mx-auto mb-4">
                    <MessageSquare className="h-12 w-12 text-accent-primary/50" />
          </div>
                  <h3 className="text-lg font-semibold text-text-primary mb-2">No conversations yet</h3>
                  <p className="text-text-secondary mb-4">Start chatting to see your conversation history here.</p>
                  <Button onClick={() => navigate(ROUTES.CHAT)} className="btn-premium">
                    Go to Chat
                  </Button>
                </CardContent>
              </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Conversations List */}
            <div className="lg:col-span-1">
                  <Card className="premium-card border-accent-primary/10">
                    <CardHeader>
                      <CardTitle className="text-lg font-bold text-text-primary">Conversations</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                {conversations.map((conv) => (
                        <div
                          key={conv.id}
                          className={`p-4 rounded-xl cursor-pointer transition-all duration-300 ${
                            selectedConversationId === conv.id
                              ? "bg-accent-primary/20 border-2 border-accent-primary/30"
                              : "border border-border-subtle/50 bg-bg-elevated/30 hover:bg-bg-elevated/50"
                          }`}
                          onClick={() => selectConversation(conv.id)}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-text-primary truncate mb-1">
                                {conv.title || "Untitled Conversation"}
                              </div>
                              <div className="text-xs text-text-muted">
                                {formatDateTime(conv.updated_at)}
                              </div>
                        </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 rounded-lg hover:bg-danger/20 hover:text-danger"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteConversation(conv.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      ))}
                    </CardContent>
                  </Card>
            </div>

                {/* Conversation Messages */}
            <div className="lg:col-span-2">
                  <Card className="premium-card border-accent-secondary/10">
                    <CardHeader>
                      <CardTitle className="text-lg font-bold text-text-primary">
                        {conversations.find(c => c.id === selectedConversationId)?.title || "Select a conversation"}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                  {loadingMessages ? (
                    <div className="text-center py-8">
                          <div className="animate-spin rounded-full h-10 w-10 border-3 border-accent-primary border-t-transparent mx-auto mb-4"></div>
                          <p className="text-text-secondary">Loading messages...</p>
                    </div>
                  ) : conversationMessages.length === 0 ? (
                    <div className="text-center py-8">
                          <p className="text-text-secondary">No messages in this conversation.</p>
                    </div>
                  ) : (
                        <div className="space-y-4">
                      {conversationMessages.map((m) => (
                            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                              <div className={`max-w-[85%] rounded-xl p-4 ${
                                m.role === 'user'
                                  ? 'bg-gradient-to-br from-accent-primary to-accent-primary/80 text-text-on-accent'
                                  : 'bg-bg-elevated border border-border-subtle/50'
                              }`}>
                                <p className="whitespace-pre-wrap text-sm">{m.content}</p>
                            {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
                                  <div className="mt-3 pt-3 border-t border-border-subtle/50">
                                    <div className="text-xs font-semibold text-text-secondary mb-2">Sources:</div>
                                <div className="flex flex-wrap gap-2">
                                  {m.citations.map((_, idx) => (
                                        <Button
                                          key={idx}
                                          size="sm"
                                          variant="outline"
                                          className="rounded-lg text-xs"
                                          onClick={() => openCitationModal(idx)}
                                        >
                                      [{idx + 1}]
                                    </Button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
          </TabsContent>

          {/* Search History Tab */}
          <TabsContent value="search" className="space-y-4">
            {loadingHistory ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-3 border-accent-primary border-t-transparent mx-auto mb-4"></div>
                <p className="text-text-secondary">Loading search history...</p>
              </div>
            ) : searchHistory.length === 0 ? (
              <Card className="premium-card border-accent-primary/10">
                <CardContent className="py-12 text-center">
                  <div className="rounded-2xl bg-accent-primary/10 p-6 w-fit mx-auto mb-4">
                    <Search className="h-12 w-12 text-accent-primary/50" />
                  </div>
                  <h3 className="text-lg font-semibold text-text-primary mb-2">No search history</h3>
                  <p className="text-text-secondary mb-4">Your search queries will appear here.</p>
                  <Button onClick={() => navigate(ROUTES.SEARCH)} className="btn-premium">
                    Start Searching
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {searchHistory.map((item) => (
                  <Card key={item.id} className="premium-card border-accent-primary/10 hover:border-accent-primary/30 transition-all duration-300">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <Search className="h-4 w-4 text-accent-primary" />
                            <span className="font-semibold text-text-primary">{item.query || item.search_query || 'Unknown query'}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-text-muted">
                            <Clock className="h-3 w-3" />
                            <span>{formatDateTime(item.created_at)}</span>
                            {(item.results_count !== undefined || item.result_count !== undefined) && (
                              <Badge variant="outline" className="rounded-lg">
                                {(item.results_count || item.result_count || 0)} results
                              </Badge>
                            )}
                          </div>
                          {item.document_ids && item.document_ids.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {item.document_ids.slice(0, 3).map((docId) => (
                                <Badge key={docId} variant="outline" className="rounded-lg text-xs">
                                  {docId.substring(0, 8)}...
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/search?q=${encodeURIComponent(item.query || item.search_query || '')}`)}
                            className="rounded-xl"
                          >
                            View
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="rounded-xl hover:bg-danger/20 hover:text-danger"
                            onClick={() => handleDeleteSearchHistory(item.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Query History Tab */}
          <TabsContent value="query" className="space-y-4">
            {queryHistory.length === 0 ? (
              <Card className="premium-card border-accent-primary/10">
                <CardContent className="py-12 text-center">
                  <div className="rounded-2xl bg-accent-primary/10 p-6 w-fit mx-auto mb-4">
                    <FileText className="h-12 w-12 text-accent-primary/50" />
                  </div>
                  <h3 className="text-lg font-semibold text-text-primary mb-2">No query history</h3>
                  <p className="text-text-secondary mb-4">Your document queries will appear here.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {queryHistory.map((item) => (
                  <Card key={item.id} className="premium-card border-accent-secondary/10 hover:border-accent-secondary/30 transition-all duration-300">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <FileText className="h-4 w-4 text-accent-secondary" />
                            <span className="font-semibold text-text-primary">{item.query}</span>
                          </div>
                          {item.response && (
                            <p className="text-sm text-text-secondary line-clamp-2 mb-2">{item.response}</p>
                          )}
                          <div className="flex items-center gap-3 text-xs text-text-muted">
                            <Clock className="h-3 w-3" />
                            <span>{formatDateTime(item.created_at)}</span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="rounded-xl hover:bg-danger/20 hover:text-danger"
                          onClick={async () => {
                            try {
                              const token = await getToken();
                              if (token) {
                                await apiService.deleteQueryHistoryItem(item.id, token);
                                setQueryHistory(prev => prev.filter(h => h.id !== item.id));
                                toast({ title: "Success", description: "Query history item deleted." });
                              }
                            } catch (error: any) {
                              console.error('Error deleting query history:', error);
                              toast({ title: "Error", description: "Failed to delete query history.", variant: "destructive" });
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Citation Modal */}
      <PDFModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        documentTitle={modalDocTitle}
        documentId={modalDocId}
        initialPage={modalInitialPage}
      />
    </div>
  );
}
