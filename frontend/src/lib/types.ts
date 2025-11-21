/**
 * Shared TypeScript Types and Interfaces
 * 
 * Centralized type definitions used across the application.
 * Re-exported from api.ts for convenience, plus additional UI-specific types.
 */

// Re-export API types
export type {
  Document,
  SearchResult,
  SearchResponse,
  QueryResponse,
  Favorite,
  QueryHistoryItem,
  SearchHistoryItem,
  Conversation,
  ChatMessage,
  Tag,
} from "./api";

/**
 * UI-specific types
 */

export interface PageMeta {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

export interface NavItem {
  title: string;
  href: string;
  icon: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
  external?: boolean;
}

export interface StatusIndicator {
  status: "idle" | "loading" | "success" | "error";
  message?: string;
}

export interface AnalyticsMetric {
  label: string;
  value: string | number;
  change?: {
    value: number;
    trend: "up" | "down" | "neutral";
  };
  icon?: React.ReactNode;
}

export interface SourceCitation {
  documentId: string;
  documentTitle: string;
  page?: number;
  chunkIndex: number;
  score: number;
  textPreview: string;
}

export interface ChatMessageUI {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceCitation[];
  timestamp: Date;
  isLoading?: boolean;
}

