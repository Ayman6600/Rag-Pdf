import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { FileText, Heart, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DocumentCard, Document } from "@/components/DocumentCard";
import { apiService, SearchResult } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { EnhancedSearchBar } from "@/components/EnhancedSearchBar";

export default function SearchResults() {
  const location = useLocation();
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { toast } = useToast();

  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [hybrid, setHybrid] = useState(false);
  const [rerank, setRerank] = useState(false);

  // Parse query parameters
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get("q") || "";
    const h = params.get("hybrid") === "true";
    const r = params.get("rerank") === "true";

    setQuery(q);
    setHybrid(h);
    setRerank(r);

    if (q) {
      performSearch(q, h, r);
    }
  }, [location.search]);

  const performSearch = async (
    searchQuery: string,
    useHybrid: boolean,
    useRerank: boolean
  ) => {
    try {
      setLoading(true);
      const token = await getToken();
      const response = await apiService.searchDocuments(
        searchQuery,
        {
          limit: 20,
          hybrid: useHybrid,
          rerank: useRerank,
        },
        token || undefined
      );

      setSearchResults(response.results || []);
    } catch (error: any) {
      console.error("Error searching documents:", error);
      const errorMsg =
        error?.message ||
        error?.error ||
        "Failed to search documents. Please try again.";
      toast({
        title: "Error",
        description: errorMsg,
        variant: "destructive",
      });
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (
    newQuery: string,
    useHybrid: boolean,
    useRerank: boolean
  ) => {
    if (newQuery.trim()) {
      navigate(
        `/search?q=${encodeURIComponent(
          newQuery
        )}&hybrid=${useHybrid}&rerank=${useRerank}`
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Search Results</h1>
        <p className="text-muted-foreground">
          Found {searchResults.length} results for "{query}"
        </p>
      </div>

      {/* Search bar */}
      <Card>
        <CardHeader>
          <CardTitle>Refine Your Search</CardTitle>
          <CardDescription>Search across all your documents</CardDescription>
        </CardHeader>
        <CardContent>
          <EnhancedSearchBar
            onSearch={handleSearch}
            placeholder="Search documents..."
          />
        </CardContent>
      </Card>

      {/* Search results */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      ) : searchResults.length > 0 ? (
        <div className="grid gap-6">
          <div className="space-y-4">
            {searchResults.map((result, index) => (
              <Card
                key={`${result.document.id}-${result.chunk_index}`}
                className="hover:bg-accent transition-colors h-full flex flex-col"
              >
                <CardHeader className="flex-shrink-0">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        {result.document.title || result.document.filename}
                      </CardTitle>
                      <CardDescription>
                        Matched chunk {result.chunk_index + 1} • Score:{" "}
                        {(result.score * 100).toFixed(1)}%
                        {result.keyword_score !== undefined &&
                          ` • Keyword: ${(result.keyword_score * 100).toFixed(
                            1
                          )}%`}
                        {result.tfidf_score !== undefined &&
                          ` • TF-IDF: ${(result.tfidf_score * 100).toFixed(
                            1
                          )}%`}
                      </CardDescription>
                    </div>
                    <Button
                      size="icon"
                      onClick={() =>
                        window.location.assign(
                          `/document/${result.document.id}`
                        )
                      }
                    >
                      <Heart className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="flex-grow">
                  <p className="text-muted-foreground line-clamp-3">
                    {result.chunk_text}
                  </p>
                  <div className="mt-4">
                    <Button
                      size="sm"
                      onClick={() =>
                        window.location.assign(
                          `/document/${result.document.id}`
                        )
                      }
                    >
                      View Document
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Search className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No results found</h3>
            <p className="text-muted-foreground mb-4">
              Try adjusting your search terms or using different search options
            </p>
            <Button onClick={() => navigate("/documents")}>
              Browse Documents
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
