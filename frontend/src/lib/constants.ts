/**
 * Application Constants
 * 
 * Centralized configuration for routes, API endpoints, and app-wide settings.
 * This makes it easy to update routes or configuration in one place.
 */

export const ROUTES = {
  HOME: "/home",
  CHAT: "/chat",
  DOCUMENTS: "/documents",
  FAVORITES: "/favorites",
  HISTORY: "/history",
  SEARCH: "/search",
  SETTINGS: "/settings",
  UPLOAD: "/upload",
  SIGN_IN: "/sign-in",
  SIGN_UP: "/sign-up",
  LANDING: "/",
} as const;

export const API_ENDPOINTS = {
  DOCUMENTS: "/api/docs/",
  SEARCH: "/api/search/",
  QUERY: "/api/docs/query/",
  FAVORITES: "/api/favorites/",
  HISTORY: "/api/history/",
  UPLOAD: "/api/docs/upload/",
  TAGS: "/api/tags/",
  CHAT: "/api/chat/",
} as const;

export const APP_CONFIG = {
  NAME: "RAG Document Retrieval System",
  SHORT_NAME: "RAG Retrieval",
  DESCRIPTION: "AI-powered document search and Q&A using RAG",
  MAX_FILE_SIZE_MB: 50,
  SUPPORTED_FILE_TYPES: [".pdf"],
} as const;

export const QUERY_OPTIONS = {
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 100,
  DEFAULT_HYBRID: false,
  DEFAULT_RERANK: false,
} as const;

export const CHAT_CONFIG = {
  MAX_MESSAGE_LENGTH: 2000,
  TYPING_INDICATOR_DELAY: 500, // ms
} as const;

