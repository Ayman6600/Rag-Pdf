const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000/api";

// Type definitions
export interface Document {
  id: string;
  title: string;
  filename: string;
  summary: string;
  summary_generated_at?: string;
  created_at: string;
  file_size?: number;
  file_size_mb?: number;
  tags?: Tag[];
  tag_ids?: string[];
  notes?: string;
  clerk_user_id?: string;
}

export interface SearchResult {
  document: Document;
  score: number;
  keyword_score?: number;
  tfidf_score?: number;
  chunk_text: string;
  chunk_index: number;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
  hybrid?: boolean;
  reranked?: boolean;
}

export interface QueryResponse {
  answer: string;
  sources: Array<{
    document_id: string;
    chunk_index: number;
    score: number;
    text_preview: string;
    page?: number;
    semantic_score?: number;
    keyword_score?: number;
    tfidf_score?: number;
  }>;
  query: string;
}

export interface Favorite {
  id: number;
  document: Document;
  created_at: string;
}

export interface QueryHistoryItem {
  id: number;
  query: string;
  response: string;
  document_ids: string[];
  created_at: string;
  result_count?: number;
}

export interface SearchHistoryItem {
  id: number;
  query?: string;
  search_query?: string;
  results_count?: number;
  result_count?: number;
  created_at: string;
  document_ids?: string[];
}

export interface Conversation {
  id: string;
  clerk_user_id: string;
  title?: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  conversation: string;
  role: "user" | "assistant";
  content: string;
  citations: Array<{
    document_id: string;
    chunk_index: number;
    score: number;
    text_preview: string;
    page?: number;
    semantic_score?: number;
    keyword_score?: number;
    tfidf_score?: number;
  }>;
  document_ids: string[];
  created_at: string;
}

// Custom error class with status code
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public originalError?: unknown
  ) {
    super(message);
    this.name = "ApiError";
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

// Request configuration interface
interface RequestConfig {
  method?: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
  body?: BodyInit;
  headers?: Record<string, string>;
  token?: string;
  isFormData?: boolean;
}

export class ApiService {
  /**
   * Get headers for API requests
   */
  private getHeaders(token?: string, isFormData = false): Record<string, string> {
    const headers: Record<string, string> = {};

    if (!isFormData) {
      headers["Content-Type"] = "application/json";
    }

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Parse error response and create standardized error
   */
  private async parseError(
    response: Response,
    defaultMessage: string
  ): Promise<ApiError> {
    let errorMessage = defaultMessage;
    let errorData: any = null;

    try {
      const errorText = await response.text();
      if (errorText) {
        try {
          errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
      }
    } catch {
      // If parsing fails, use default message
    }

    return new ApiError(errorMessage, response.status, errorData);
  }

  /**
   * Centralized fetch wrapper with error handling
   */
  private async request<T>(
    endpoint: string,
    config: RequestConfig = {}
  ): Promise<T> {
    const {
      method = "GET",
      body,
      token,
      isFormData = false,
    } = config;

    const headers = {
      ...this.getHeaders(token, isFormData),
      ...(config.headers || {}),
    };

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method,
        headers,
        body,
      });

      if (!response.ok) {
        throw await this.parseError(
          response,
          `Request failed: ${response.statusText}`
        );
      }

      // Handle empty responses (e.g., DELETE requests with 204 No Content)
      if (response.status === 204) {
        return undefined as T;
      }

      // Get response text first to check if it's empty
      const text = await response.text();
      
      // If response is empty, return undefined (for void return types)
      if (!text || text.trim() === "") {
        return undefined as T;
      }

      // Try to parse as JSON
      try {
        return JSON.parse(text);
      } catch (parseError) {
        // If JSON parsing fails, it might be a text response or malformed JSON
        // For now, throw an error to indicate the response format is unexpected
        throw new ApiError(
          `Invalid JSON response: ${parseError instanceof Error ? parseError.message : "Unknown parsing error"}`,
          response.status,
          text
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      // Handle network errors or other exceptions
      throw new ApiError(
        error instanceof Error ? error.message : "Network error occurred",
        0,
        error
      );
    }
  }

  // Document methods
  async getDocuments(): Promise<{ results: Document[]; count: number }> {
    return this.request("/docs/");
  }

  async getDocumentSummary(
    documentId: string
  ): Promise<{ summary: string; generated_at: string }> {
    return this.request(`/docs/${documentId}/summary/`);
  }

  async getUserDocuments(token?: string): Promise<Document[]> {
    return this.request("/docs/user/", { token });
  }

  async getDocumentDetails(documentId: string, token?: string): Promise<Document> {
    return this.request(`/docs/${documentId}/`, { token });
  }

  async updateDocument(
    documentId: string,
    updates: {
      title?: string;
      notes?: string;
      tagIds?: string[];
    },
    token?: string
  ): Promise<Document> {
    return this.request(`/docs/${documentId}/update/`, {
      method: "PATCH",
      body: JSON.stringify(updates),
      token,
    });
    }

  async deleteDocument(documentId: string, token?: string): Promise<void> {
    return this.request(`/docs/${documentId}/delete/`, {
      method: "DELETE",
      token,
    });
  }

  getDocumentFileUrl(documentId: string): string {
    return `${API_BASE_URL}/docs/${documentId}/file/`;
  }

  // Search and Query methods
  async searchDocuments(
    query: string,
    options: {
      limit?: number;
      hybrid?: boolean;
      rerank?: boolean;
      tagIds?: string[];
      dateFrom?: string;
      dateTo?: string;
      minFileSize?: number;
      maxFileSize?: number;
      userDocumentsOnly?: boolean;
    } = {},
    token?: string
  ): Promise<SearchResponse> {
    const {
      limit = 10,
      hybrid = false,
      rerank = false,
      tagIds,
      dateFrom,
      dateTo,
      minFileSize,
      maxFileSize,
      userDocumentsOnly,
    } = options;

    return this.request("/search/", {
      method: "POST",
      body: JSON.stringify({
        query,
        limit,
        hybrid,
        rerank,
        tag_ids: tagIds,
        date_from: dateFrom,
        date_to: dateTo,
        min_file_size: minFileSize,
        max_file_size: maxFileSize,
        user_documents_only: userDocumentsOnly,
      }),
      token,
    });
  }

  async queryDocuments(
    query: string,
    documentIds?: string[],
    token?: string
  ): Promise<QueryResponse> {
    return this.request("/docs/query/", {
      method: "POST",
      body: JSON.stringify({ query, document_ids: documentIds }),
      token,
    });
    }

  // Favorites methods
  async getFavorites(token?: string): Promise<Favorite[]> {
    return this.request("/favorites/", { token });
  }

  async addFavorite(documentId: string, token?: string): Promise<Favorite> {
    return this.request("/favorites/add/", {
      method: "POST",
      body: JSON.stringify({ document_id: documentId }),
      token,
    });
  }

  async removeFavorite(documentId: string, token?: string): Promise<void> {
    return this.request(`/favorites/${documentId}/`, {
      method: "DELETE",
      token,
    });
  }

  // History methods
  async getQueryHistory(token: string): Promise<QueryHistoryItem[]> {
    return this.request("/history/", { token });
  }

  async getSearchHistory(token?: string): Promise<SearchHistoryItem[]> {
    return this.request("/history/", { token });
  }

  async deleteQueryHistoryItem(
    historyId: number,
    token: string
  ): Promise<void> {
    return this.request(`/history/${historyId}/`, {
      method: "DELETE",
      token,
    });
  }

  async deleteSearchHistoryItem(
    historyId: number,
    token?: string
  ): Promise<void> {
    return this.request(`/history/${historyId}/`, {
      method: "DELETE",
      token,
    });
  }

  // Chat/Conversation methods
  async createConversation(
    token?: string
  ): Promise<{ conversation_id: string }> {
    return this.request("/chat/conversations/", {
      method: "POST",
      body: JSON.stringify({}),
      token,
    });
  }

  async listConversations(token?: string): Promise<Conversation[]> {
    return this.request("/chat/conversations/list/", { token });
  }

  async getConversationMessages(
    conversationId: string,
    token?: string
  ): Promise<ChatMessage[]> {
    return this.request(
      `/chat/conversations/${conversationId}/messages/`,
      { token }
    );
  }

  async sendChatMessage(
    conversationId: string,
    content: string,
    token?: string
  ): Promise<{ answer: string; sources: QueryResponse["sources"] }> {
    return this.request(
      `/chat/conversations/${conversationId}/message/`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
        token,
    }
    );
  }

  async deleteConversation(
    conversationId: string,
    token?: string
  ): Promise<void> {
    return this.request(
      `/chat/conversations/${conversationId}/delete/`,
      {
        method: "DELETE",
        token,
      }
    );
  }

  // Upload methods
  async uploadPdf(
    file: File,
    token?: string,
    tagIds?: string[]
  ): Promise<{ message: string; document: Document }> {
    const formData = new FormData();
    formData.append("file", file);
    if (tagIds?.length) {
      tagIds.forEach((tagId) => formData.append("tag_ids", tagId));
    }

    return this.request("/docs/upload/", {
      method: "POST",
      body: formData,
      token,
      isFormData: true,
    });
  }

  async uploadPdfs(
    files: File[],
    token?: string,
    tagIds?: string[]
  ): Promise<{
    message: string;
    documents: Document[];
    errors?: Array<{ file: string; error: string }>;
  }> {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    if (tagIds?.length) {
      tagIds.forEach((tagId) => formData.append("tag_ids", tagId));
    }

    return this.request("/docs/upload/", {
      method: "POST",
      body: formData,
      token,
      isFormData: true,
    });
  }

  // Tag methods
  async getTags(token?: string): Promise<Tag[]> {
    return this.request("/tags/", { token });
  }

  async createTag(
    name: string,
    color: string = "#3b82f6",
    token?: string
  ): Promise<Tag> {
    return this.request("/tags/create/", {
      method: "POST",
      body: JSON.stringify({ name, color }),
      token,
    });
  }
}

export const apiService = new ApiService();
