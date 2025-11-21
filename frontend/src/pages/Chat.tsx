import { useState, useEffect, useCallback } from "react";
import { useAuth, useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MessageSquare, Send, Plus, Trash2, FileText } from "lucide-react";
import {
  apiService,
  Conversation as ApiConversation,
  ChatMessage as ApiChatMessage,
} from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function Chat() {
  const { getToken } = useAuth();
  const { isSignedIn } = useUser();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [conversations, setConversations] = useState<ApiConversation[]>([]);
  const [activeConversation, setActiveConversation] =
    useState<ApiConversation | null>(null);
  const [messages, setMessages] = useState<ApiChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationsLoading, setConversationsLoading] = useState(true);

  // Load conversations on component mount and when auth status changes
  const loadConversations = useCallback(async () => {
    try {
      setConversationsLoading(true);

      // Only load conversations if signed in
      if (!isSignedIn) {
        setConversations([]);
        return;
      }

      const token = await getToken();
      if (token) {
        const data = await apiService.listConversations(token);
        setConversations(data);

        // Set first conversation as active if none is selected
        if (data.length > 0 && !activeConversation) {
          setActiveConversation(data[0]);
        }
      } else {
        setConversations([]);
      }
    } catch (error: any) {
      console.error("Error loading conversations:", error);
      // Only show toast for non-auth errors
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      if (
        error?.status !== 401 &&
        !errorMessage.includes("Authentication") &&
        !errorMessage.includes("401")
      ) {
        toast({
          title: "Error",
          description: "Failed to load conversations. Please try again.",
          variant: "destructive",
        });
      }
      setConversations([]);
    } finally {
      setConversationsLoading(false);
    }
  }, [isSignedIn, getToken, activeConversation, toast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load messages when active conversation changes
  useEffect(() => {
    if (activeConversation) {
      loadMessages(activeConversation.id);
    } else {
      setMessages([]);
    }
  }, [activeConversation]);

  const loadMessages = async (conversationId: string) => {
    try {
      if (!isSignedIn) {
        setMessages([]);
        return;
      }

      const token = await getToken();
      if (token) {
        const data = await apiService.getConversationMessages(
          conversationId,
          token
        );
        setMessages(data);
      } else {
        setMessages([]);
      }
    } catch (error: any) {
      console.error("Error loading messages:", error);
      // Only show toast for non-auth errors
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      if (
        error?.status !== 401 &&
        !errorMessage.includes("Authentication") &&
        !errorMessage.includes("401")
      ) {
        toast({
          title: "Error",
          description: "Failed to load messages. Please try again.",
          variant: "destructive",
        });
      }
      setMessages([]);
    }
  };

  const createNewConversation = async () => {
    try {
      if (!isSignedIn) {
        toast({
          title: "Authentication Required",
          description: "Please sign in to create conversations.",
          variant: "destructive",
        });
        return;
      }

      const token = await getToken();
      if (!token) {
        toast({
          title: "Authentication Required",
          description: "Please sign in to create conversations.",
          variant: "destructive",
        });
        return;
      }

      const response = await apiService.createConversation(token);
      const newConversation: ApiConversation = {
        id: response.conversation_id,
        clerk_user_id: "", // Will be set by backend
        title: "New Conversation",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      setConversations((prev) => [newConversation, ...prev]);
      setActiveConversation(newConversation);
      setMessages([]);
    } catch (error: any) {
      console.error("Error creating conversation:", error);
      // Only show toast for non-auth errors
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      if (
        error?.status !== 401 &&
        !errorMessage.includes("Authentication") &&
        !errorMessage.includes("401")
      ) {
        toast({
          title: "Error",
          description: "Failed to create new conversation. Please try again.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Authentication Required",
          description: "Please sign in to create conversations.",
          variant: "destructive",
        });
      }
    }
  };

  const deleteConversation = async (conversationId: string) => {
    try {
      const token = await getToken();
      await apiService.deleteConversation(conversationId, token || undefined);

      // Remove from conversations list
      setConversations((prev) =>
        prev.filter((conv) => conv.id !== conversationId)
      );

      // If deleted conversation was active, select another one or clear
      if (activeConversation?.id === conversationId) {
        const remaining = conversations.filter(
          (conv) => conv.id !== conversationId
        );
        setActiveConversation(remaining.length > 0 ? remaining[0] : null);
        setMessages([]);
      }

      toast({
        title: "Success",
        description: "Conversation deleted successfully.",
      });
    } catch (error) {
      console.error("Error deleting conversation:", error);
      toast({
        title: "Error",
        description: "Failed to delete conversation. Please try again.",
        variant: "destructive",
      });
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !activeConversation || isLoading) return;

    try {
      setIsLoading(true);
      const token = await getToken();

      // Send message to API
      const response = await apiService.sendChatMessage(
        activeConversation.id,
        input,
        token || undefined
      );

      // Refresh messages to get the complete conversation
      await loadMessages(activeConversation.id);
      setInput("");
    } catch (error) {
      console.error("Error sending message:", error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return (
      date.toLocaleDateString() +
      " " +
      date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    );
  };

  return (
    <div className="min-h-screen bg-bg animate-fade-in">
      <div className="container mx-auto px-4 py-6 h-[calc(100vh-4rem)]">
        <div className="flex h-full gap-4">
          {/* Conversations Sidebar - Premium Glass Card */}
          <div className="w-80 premium-card flex flex-col border-accent-primary/10">
            <div className="p-6 border-b border-border-subtle/50">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-accent-primary" />
                  Conversations
                </h2>
                <Button
                  size="sm"
                  onClick={createNewConversation}
                  disabled={conversationsLoading}
                  className="rounded-xl bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent shadow-lg shadow-accent-primary/30 hover:shadow-accent-primary/50 transition-all duration-300 hover:scale-105"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <ScrollArea className="flex-1">
              {conversationsLoading ? (
                <div className="p-8 text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-3 border-accent-primary border-t-transparent mx-auto mb-3"></div>
                  <p className="text-sm text-text-secondary">
                    Loading conversations...
                  </p>
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="rounded-2xl bg-accent-primary/10 p-6 mb-4 mx-auto w-fit">
                    <MessageSquare className="h-12 w-12 text-accent-primary/50" />
                  </div>
                  <p className="text-sm text-text-secondary font-medium mb-1">
                    No conversations yet
                  </p>
                  <p className="text-xs text-text-muted">
                    Start a new one to get started!
                  </p>
                </div>
              ) : (
                <div className="p-3 space-y-2">
                  {conversations.map((conversation, index) => (
                    <div
                      key={conversation.id}
                      className={`
                        p-4 rounded-xl cursor-pointer transition-all duration-300 group
                        ${
                          activeConversation?.id === conversation.id
                            ? "bg-accent-primary/20 border-2 border-accent-primary/30 shadow-lg shadow-accent-primary/20"
                            : "border border-border-subtle/50 bg-bg-elevated/30 hover:bg-bg-elevated/50 hover:border-accent-primary/20 hover-lift"
                        }
                      `}
                      onClick={() => setActiveConversation(conversation)}
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-text-primary truncate mb-1">
                            {conversation.title || "Untitled Conversation"}
                          </div>
                          <div className="text-xs text-text-muted">
                            {formatDateTime(conversation.updated_at)}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-300 hover:bg-danger/20 hover:text-danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteConversation(conversation.id);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Chat Area - Premium Glass Card */}
          <div className="flex-1 flex flex-col premium-card border-accent-secondary/10">
            {activeConversation ? (
              <>
                <div className="p-6 border-b border-border-subtle/50">
                  <h2 className="text-xl font-bold text-text-primary truncate flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-accent-secondary" />
                    {activeConversation.title || "Untitled Conversation"}
                  </h2>
                </div>

                <ScrollArea className="flex-1 p-6">
                  <div className="space-y-6 max-w-4xl mx-auto">
                    {messages.length === 0 ? (
                      <div className="text-center py-16 animate-fade-in">
                        <div className="rounded-2xl bg-gradient-to-br from-accent-primary/20 to-accent-secondary/20 p-8 w-fit mx-auto mb-6">
                          <MessageSquare className="h-16 w-16 text-accent-primary" />
                        </div>
                        <h3 className="text-xl font-bold text-text-primary mb-2">
                          Start a conversation
                        </h3>
                        <p className="text-sm text-text-secondary max-w-md mx-auto">
                          Ask questions about your documents and get AI-powered
                          answers with citations.
                        </p>
                      </div>
                    ) : (
                      messages.map((message, index) => (
                        <div
                          key={message.id}
                          className={`flex gap-4 animate-slide-up ${
                            message.role === "user"
                              ? "justify-end"
                              : "justify-start"
                          }`}
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          {message.role === "assistant" && (
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-primary to-accent-primary/70 flex items-center justify-center flex-shrink-0 shadow-lg shadow-accent-primary/30">
                              <MessageSquare className="h-5 w-5 text-text-on-accent" />
                            </div>
                          )}
                          <div
                            className={`max-w-[90%] rounded-2xl p-4 shadow-lg transition-all duration-300 ${
                              message.role === "user"
                                ? "bg-gradient-to-br from-accent-primary to-accent-primary/80 text-text-on-accent"
                                : "bg-bg-elevated border border-border-subtle/50"
                            }`}
                          >
                            <div className="prose prose-sm max-w-none">
                              <p
                                className={`mb-0 whitespace-pre-wrap ${
                                  message.role === "user"
                                    ? "text-text-on-accent"
                                    : "text-text-primary"
                                }`}
                              >
                                {message.content}
                              </p>
                            </div>

                            {message.role === "assistant" &&
                              message.citations &&
                              message.citations.length > 0 && (
                                <div className="mt-4 pt-4 border-t border-border-subtle/50">
                                  <div className="text-xs font-semibold text-text-secondary mb-2 uppercase tracking-wider">
                                    Sources:
                                  </div>
                                  <div className="space-y-2">
                                    {message.citations
                                      .slice(0, 3)
                                      .map((citation, idx) => (
                                        <div
                                          key={idx}
                                          className="flex items-start gap-3 p-2 rounded-xl bg-bg-elevated/50 border border-border-subtle/30 hover:border-accent-secondary/30 transition-all duration-300"
                                        >
                                          <FileText className="h-4 w-4 mt-0.5 flex-shrink-0 text-accent-secondary" />
                                          <div className="flex-1 min-w-0">
                                            <div className="text-xs font-semibold text-text-primary mb-1">
                                              {citation.document_id.substring(
                                                0,
                                                8
                                              )}
                                              ...
                                            </div>
                                            <div className="text-xs text-text-muted truncate">
                                              {citation.text_preview.substring(
                                                0,
                                                100
                                              )}
                                              ...
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                  </div>
                                </div>
                              )}
                          </div>
                          {message.role === "user" && (
                            <div className="w-10 h-10 rounded-xl bg-bg-elevated border border-border-subtle/50 flex items-center justify-center flex-shrink-0">
                              <span className="text-sm font-semibold text-text-primary">
                                You
                              </span>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    {isLoading && (
                      <div className="flex gap-4 justify-start animate-fade-in">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-primary to-accent-primary/70 flex items-center justify-center flex-shrink-0 shadow-lg shadow-accent-primary/30">
                          <MessageSquare className="h-5 w-5 text-text-on-accent" />
                        </div>
                        <div className="bg-bg-elevated border border-border-subtle/50 rounded-2xl p-4 max-w-[90%] shadow-lg">
                          <div className="flex items-center gap-3">
                            <div className="animate-spin rounded-full h-5 w-5 border-3 border-accent-primary border-t-transparent"></div>
                            <span className="text-sm text-text-secondary font-medium">
                              AI is thinking...
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>

                <div className="p-6 border-t border-border-subtle/50">
                  <div className="max-w-4xl mx-auto">
                    <div className="flex gap-3">
                      <Input
                        placeholder="Ask anything about your documents..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && !e.shiftKey && sendMessage()
                        }
                        className="flex-1 min-h-[56px] text-base rounded-xl bg-bg-elevated border-border-subtle/50 focus:border-accent-primary focus:ring-2 focus:ring-accent-primary/20 transition-all duration-300"
                        disabled={isLoading}
                      />
                      <Button
                        onClick={sendMessage}
                        size="lg"
                        disabled={isLoading || !input.trim()}
                        className="px-6 rounded-xl bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent shadow-lg shadow-accent-primary/30 hover:shadow-accent-primary/50 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                      >
                        {isLoading ? (
                          <div className="animate-spin rounded-full h-5 w-5 border-3 border-text-on-accent border-t-transparent"></div>
                        ) : (
                          <Send className="h-5 w-5" />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-text-muted mt-3 text-center">
                      Press Enter to send, Shift+Enter for new line
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center animate-fade-in">
                <div className="rounded-2xl bg-gradient-to-br from-accent-primary/20 to-accent-secondary/20 p-8 mb-6">
                  <MessageSquare className="h-16 w-16 text-accent-primary" />
                </div>
                <h3 className="text-2xl font-bold text-text-primary mb-3">
                  No Conversation Selected
                </h3>
                <p className="text-text-secondary mb-6 max-w-md">
                  Select a conversation from the sidebar or create a new one to
                  get started.
                </p>
                <Button
                  onClick={createNewConversation}
                  className="btn-premium bg-accent-primary hover:bg-accent-primary/90 text-text-on-accent rounded-xl shadow-lg shadow-accent-primary/30 hover:shadow-accent-primary/50"
                >
                  <Plus className="h-5 w-5 mr-2" />
                  New Conversation
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
