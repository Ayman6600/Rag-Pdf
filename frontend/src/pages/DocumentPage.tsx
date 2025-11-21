import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { ArrowLeft, Heart, Share2, Download, FileText, MessageSquare, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PDFViewer } from "@/components/PDFViewer";
import { apiService, Document as ApiDocument } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const DOCUMENT_ID_REGEX = /^[a-f0-9]{32}$/i;

export default function DocumentPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { toast } = useToast();
  
  const [document, setDocument] = useState<ApiDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("viewer");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isDocumentIdValid = useMemo(() => {
    if (!documentId) return false;
    return DOCUMENT_ID_REGEX.test(documentId);
  }, [documentId]);

  useEffect(() => {
    if (documentId && isDocumentIdValid) {
      loadDocument();
    } else if (documentId && !isDocumentIdValid) {
      toast({
        title: "Invalid Document ID",
        description: "The document identifier is not valid. Please select a document from the list.",
        variant: "destructive",
      });
      navigate("/documents");
    }
  }, [documentId, isDocumentIdValid]);

  const loadDocument = async () => {
    if (!documentId || !isDocumentIdValid) {
      toast({
        title: "Error",
        description: "Invalid document ID.",
        variant: "destructive",
      });
      navigate('/documents');
      return;
    }

    try {
      setLoading(true);
      const token = await getToken();
      
      // Primary method: Try to get document directly by ID (most reliable)
      try {
        const doc = await apiService.getDocumentDetails(documentId, token || undefined);
        if (doc && doc.id) {
          // Ensure document has required properties
          if (!doc.title && !doc.filename) {
            console.warn('Document missing title and filename:', doc);
          }
          setDocument(doc);
          await loadFavoriteStatus();
          return;
        } else {
          console.warn('Document details returned invalid document:', doc);
        }
      } catch (directError: any) {
        // If direct fetch fails with 403/404, try user documents
        if (directError.status === 403 || directError.status === 404) {
          console.log('Direct fetch returned 403/404, trying user documents:', directError);
        } else {
          console.log('Direct document fetch error:', directError);
        }
      }
      
      // Fallback: Try to get from user documents list
      try {
        const userDocs = await apiService.getUserDocuments(token || undefined);
        const doc = userDocs.find((d: ApiDocument) => d.id === documentId);
        
        if (doc) {
          setDocument(doc);
          await loadFavoriteStatus();
          return;
        }
      } catch (userDocError) {
        console.log('User documents fetch failed:', userDocError);
      }
      
      // Last resort: Try paginated documents list (only if not authenticated)
      if (!token) {
        try {
          const data = await apiService.getDocuments();
          const doc = data.results?.find((d: ApiDocument) => d.id === documentId);
      
      if (doc) {
        setDocument(doc);
        await loadFavoriteStatus();
            return;
          }
        } catch (listError) {
          console.log('Documents list fetch failed:', listError);
        }
      }
      
      // If all methods fail, show error
        toast({
          title: "Document Not Found",
        description: "The requested document could not be found. It may have been deleted or you may not have access to it.",
          variant: "destructive",
        });
      navigate('/documents');
    } catch (error: any) {
      console.error('Error loading document:', error);
      const errorMessage = error?.message || error?.error || "Failed to load document. Please try again.";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
      // Don't navigate away on error - let user try again
    } finally {
      setLoading(false);
    }
  };

  const loadFavoriteStatus = async () => {
    try {
      const token = await getToken();
      if (token && documentId) {
        const favorites = await apiService.getFavorites(token);
        const isFav = favorites.some(fav => fav.document.id === documentId);
        setIsFavorite(isFav);
      }
    } catch (error) {
      console.log('Favorites check skipped (user not authenticated)');
    }
  };

  const handleDelete = async () => {
    if (!document || !document.id) {
      toast({
        title: "Error",
        description: "Document not available to delete.",
        variant: "destructive",
      });
      return;
    }

    // Confirm deletion
    if (!window.confirm(`Are you sure you want to delete "${document.title || document.filename}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const token = await getToken();
      if (!token) {
        toast({
          title: "Authentication Required",
          description: "Please sign in to delete documents.",
          variant: "destructive",
        });
        return;
      }

      await apiService.deleteDocument(document.id, token);
      
      toast({
        title: "Success",
        description: "Document deleted successfully.",
      });
      
      // Navigate back to documents list
      navigate('/documents');
    } catch (error: any) {
      console.error("Error deleting document:", error);
      const errorMsg = error?.message || error?.error || "Failed to delete document. Please try again.";
      toast({
        title: "Error",
        description: errorMsg,
        variant: "destructive",
      });
    }
  };

  const handleToggleFavorite = async () => {
    try {
      const token = await getToken();
      if (!token) {
        toast({
          title: "Authentication Required",
          description: "Please sign in to manage favorites.",
          variant: "destructive",
        });
        return;
      }

      if (isFavorite) {
        await apiService.removeFavorite(documentId!, token);
        setIsFavorite(false);
        toast({
          title: "Removed from Favorites",
          description: "Document has been removed from your favorites.",
        });
      } else {
        await apiService.addFavorite(documentId!, token);
        setIsFavorite(true);
        toast({
          title: "Added to Favorites",
          description: "Document has been added to your favorites.",
        });
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      toast({
        title: "Error",
        description: "Failed to update favorites. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleDownload = () => {
    if (document && documentId) {
      const link = window.document.createElement('a');
      link.href = apiService.getDocumentFileUrl(documentId);
      link.download = document.filename || `document-${documentId}.pdf`;
      link.target = '_blank';
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      
      toast({
        title: "Download Started",
        description: "Your PDF download has started.",
      });
    } else {
      toast({
        title: "Error",
        description: "Unable to download document at this time.",
        variant: "destructive",
      });
    }
  };

  const handleShare = () => {
    if (!document) return;
    if (navigator.share) {
      navigator.share({
        title: document.title || document.filename || 'Document',
        text: document.summary || '',
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link Copied",
        description: "Document link has been copied to clipboard.",
      });
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = { role: "user" as const, content: input };
    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    setIsLoading(true);

    try {
      const response = await apiService.queryDocuments(
        currentInput,
        documentId ? [documentId] : undefined
      );

      setMessages(prev => [...prev, { role: "assistant", content: response.answer }]);
    } catch (error) {
      console.error('Error querying documents:', error);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Sorry, I couldn't process your question. Please try again or check if the backend services are running properly."
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div className="animate-spin rounded-full h-12 w-12 border-3 border-accent-primary border-t-transparent mx-auto mb-4"></div>
          <p className="text-text-secondary font-medium">Loading document...</p>
        </div>
      </div>
    );
  }

  if (!document || !document.id) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div className="rounded-2xl bg-danger/10 p-8 mb-6 w-fit mx-auto">
            <FileText className="h-16 w-16 text-danger/50" />
          </div>
          <h1 className="text-2xl font-bold text-text-primary mb-4">Document Not Found</h1>
          <p className="text-text-secondary mb-6">The document you're looking for doesn't exist.</p>
          <Button onClick={() => navigate('/')} className="btn-premium bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent rounded-xl">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </div>
      </div>
    );
  }

  // Construct PDF URL
  const pdfUrl = documentId ? apiService.getDocumentFileUrl(documentId) : '';

  return (
    <div className="min-h-screen bg-bg animate-fade-in">
      {/* Premium Header */}
      <div className="border-b border-border-subtle/50 glass-effect sticky top-0 z-40">
        <div className="container mx-auto px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1 min-w-0">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => navigate('/')}
                className="rounded-xl hover:bg-bg-elevated/50 transition-all duration-300 hover:scale-105"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-bold text-text-primary truncate">
                  {document?.title || document?.filename || 'Untitled Document'}
                </h1>
                <p className="text-sm text-text-muted truncate">
                  {document?.filename || 'No filename'}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="icon" 
                onClick={handleShare}
                className="rounded-xl border-border-subtle/50 hover:border-accent-secondary/50 hover:bg-bg-elevated/50 transition-all duration-300"
                title="Share document"
              >
                <Share2 className="h-4 w-4" />
              </Button>
              <Button 
                variant="outline" 
                size="icon" 
                onClick={handleDownload}
                className="rounded-xl border-border-subtle/50 hover:border-accent-primary/50 hover:bg-bg-elevated/50 transition-all duration-300"
                title="Download document"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button 
                variant={isFavorite ? "default" : "outline"} 
                size="icon" 
                onClick={handleToggleFavorite}
                className={`rounded-xl transition-all duration-300 ${
                  isFavorite 
                    ? 'bg-accent-glow hover:bg-accent-glow/90 text-text-on-accent shadow-lg shadow-accent-glow/30' 
                    : 'border-border-subtle/50 hover:border-accent-glow/50 hover:bg-bg-elevated/50'
                }`}
                title={isFavorite ? "Remove from favorites" : "Add to favorites"}
              >
                <Heart className={`h-4 w-4 ${isFavorite ? "fill-current" : ""}`} />
              </Button>
              <Button 
                variant="outline" 
                size="icon" 
                onClick={handleDelete}
                className="rounded-xl border-border-subtle/50 hover:border-danger/50 hover:bg-danger/10 hover:text-danger transition-all duration-300"
                title="Delete document"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Premium Split View */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-180px)]">
          {/* PDF Viewer - Left Side (2/3) */}
          <div className="lg:col-span-2">
            <Card className="premium-card h-full border-accent-primary/10">
              <CardContent className="p-0 h-full">
                <PDFViewer fileUrl={pdfUrl} title={document?.title || document?.filename || 'Document'} />
              </CardContent>
            </Card>
          </div>

          {/* Q&A Sidebar - Right Side (1/3) */}
          <div className="lg:col-span-1 flex flex-col gap-6">
            {/* Document Info Card */}
            <Card className="premium-card border-accent-secondary/10">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-bold text-text-primary flex items-center gap-2">
                  <FileText className="h-5 w-5 text-accent-primary" />
                  Document Info
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {document.summary && (
                  <div>
                    <div className="text-text-muted font-semibold mb-2">Summary</div>
                    <p className="text-text-secondary leading-relaxed line-clamp-4">
                      {document.summary}
                    </p>
                  </div>
                )}
                {document.tags && document.tags.length > 0 && (
                  <div>
                    <div className="text-text-muted font-semibold mb-2">Tags</div>
                    <div className="flex flex-wrap gap-2">
                      {document.tags.map((tag) => (
                        <Badge key={tag.id} className="rounded-lg bg-accent-primary/20 text-accent-primary border-0">
                          {tag.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* AI Chat Card */}
            <Card className="premium-card border-accent-secondary/10 flex-1 flex flex-col min-h-[400px]">
              <CardHeader className="border-b border-border-subtle/50 pb-4">
                <CardTitle className="text-lg font-bold text-text-primary flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-accent-secondary" />
                  AI Assistant
                </CardTitle>
                <p className="text-sm text-text-secondary">
                  Ask questions about this document
                </p>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col p-0">
                  {/* Messages Area */}
                  <ScrollArea className="flex-1 p-6">
                  <div className="space-y-4">
                      {messages.length === 0 && (
                      <div className="text-center py-8">
                        <div className="rounded-2xl bg-gradient-to-br from-accent-primary/20 to-accent-secondary/20 p-6 w-fit mx-auto mb-4">
                          <MessageSquare className="h-12 w-12 text-accent-primary" />
                          </div>
                        <h3 className="text-base font-bold text-text-primary mb-2">Ask me anything</h3>
                        <p className="text-sm text-text-secondary mb-4">I'll help you understand this document better</p>
                        <div className="flex flex-col gap-2">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => setInput("What is this document about?")}
                            className="rounded-xl border-border-subtle/50 hover:border-accent-primary/50 hover:bg-bg-elevated/50 text-text-secondary hover:text-text-primary justify-start text-left"
                            >
                              What is this document about?
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => setInput("Summarize the key points")}
                            className="rounded-xl border-border-subtle/50 hover:border-accent-primary/50 hover:bg-bg-elevated/50 text-text-secondary hover:text-text-primary justify-start text-left"
                            >
                              Summarize the key points
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => setInput("What are the main conclusions?")}
                            className="rounded-xl border-border-subtle/50 hover:border-accent-primary/50 hover:bg-bg-elevated/50 text-text-secondary hover:text-text-primary justify-start text-left"
                            >
                              What are the main conclusions?
                            </Button>
                          </div>
                        </div>
                      )}
                      {messages.map((message, index) => (
                        <div
                          key={index}
                        className={`flex gap-3 animate-slide-up ${
                            message.role === "user" ? "justify-end" : "justify-start"
                          }`}
                        style={{ animationDelay: `${index * 50}ms` }}
                        >
                          {message.role === "assistant" && (
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-primary to-accent-primary/70 flex items-center justify-center flex-shrink-0 shadow-lg shadow-accent-primary/30">
                            <MessageSquare className="h-4 w-4 text-text-on-accent" />
                            </div>
                          )}
                          <div
                          className={`max-w-[85%] rounded-2xl p-4 shadow-md ${
                              message.role === "user"
                              ? "bg-gradient-to-br from-accent-primary to-accent-primary/80 text-text-on-accent"
                              : "bg-bg-elevated border border-border-subtle/50 text-text-primary"
                            }`}
                          >
                          <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
                            </div>
                          {message.role === "user" && (
                          <div className="w-9 h-9 rounded-xl bg-bg-elevated border border-border-subtle/50 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-semibold text-text-primary">You</span>
                            </div>
                          )}
                        </div>
                      ))}
                      {isLoading && (
                      <div className="flex gap-3 justify-start animate-fade-in">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-primary to-accent-primary/70 flex items-center justify-center flex-shrink-0 shadow-lg shadow-accent-primary/30">
                          <MessageSquare className="h-4 w-4 text-text-on-accent" />
                          </div>
                        <div className="bg-bg-elevated border border-border-subtle/50 rounded-2xl p-4 max-w-[85%] shadow-md">
                            <div className="flex items-center gap-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-accent-primary border-t-transparent"></div>
                            <span className="text-sm text-text-secondary">AI is thinking...</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </ScrollArea>

                  {/* Input Area */}
                <div className="p-4 border-t border-border-subtle/50">
                  <div className="flex gap-2">
                        <Input
                      placeholder="Ask a question..."
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
                      className="flex-1 rounded-xl bg-bg-elevated border-border-subtle/50 focus:border-accent-primary focus:ring-2 focus:ring-accent-primary/20 transition-all duration-300 text-sm"
                          disabled={isLoading}
                        />
                        <Button 
                          onClick={handleSend} 
                      size="icon"
                          disabled={isLoading || !input.trim()}
                      className="rounded-xl bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent shadow-lg shadow-accent-primary/30 hover:shadow-accent-primary/50 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                        >
                          {isLoading ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-text-on-accent border-t-transparent"></div>
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                  <p className="text-xs text-text-muted mt-2 text-center">
                    Press Enter to send
                      </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
