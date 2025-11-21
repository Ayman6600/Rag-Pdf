import { useState, useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import {
  FileText,
  Heart,
  Search,
  Upload,
  Filter,
  Grid,
  List,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentCard, Document } from "@/components/DocumentCard";
import { apiService } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { EnhancedSearchBar } from "@/components/EnhancedSearchBar";

export default function Documents() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [filteredDocuments, setFilteredDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const { getToken } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    filterDocuments();
  }, [documents, searchQuery]);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const userDocs = await apiService.getUserDocuments(token || undefined);

      // Format documents with favorite status
      const formattedDocs = userDocs.map((doc) => ({
        ...doc,
        isFavorite: false, // We would need to fetch favorites separately
      }));

      setDocuments(formattedDocs);
      setFilteredDocuments(formattedDocs);
    } catch (error) {
      console.error("Error loading documents:", error);
      toast({
        title: "Error",
        description: "Failed to load documents. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filterDocuments = () => {
    if (!searchQuery.trim()) {
      setFilteredDocuments(documents);
      return;
    }

    const filtered = documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (doc.summary &&
          doc.summary.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    setFilteredDocuments(filtered);
  };

  const handleSearch = (query: string, hybrid: boolean, rerank: boolean) => {
    setSearchQuery(query);
  };

  const toggleFavorite = async (doc: Document) => {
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

      // Toggle favorite status locally
      const updatedDocs = documents.map((d) =>
        d.id === doc.id ? { ...d, isFavorite: !d.isFavorite } : d
      );

      setDocuments(updatedDocs);
      setFilteredDocuments(updatedDocs);

      // Update on backend
      if (doc.isFavorite) {
        await apiService.removeFavorite(doc.id, token);
        toast({
          title: "Removed from Favorites",
          description: `"${doc.title}" has been removed from your favorites.`,
        });
      } else {
        await apiService.addFavorite(doc.id, token);
        toast({
          title: "Added to Favorites",
          description: `"${doc.title}" has been added to your favorites.`,
        });
      }
    } catch (error) {
      console.error("Error toggling favorite:", error);
      toast({
        title: "Error",
        description: "Failed to update favorites. Please try again.",
        variant: "destructive",
      });

      // Revert local change on error
      const revertedDocs = documents.map((d) =>
        d.id === doc.id ? { ...d, isFavorite: doc.isFavorite } : d
      );

      setDocuments(revertedDocs);
      setFilteredDocuments(revertedDocs);
    }
  };

  const handleDelete = async (doc: Document) => {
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

      // Delete from backend
      await apiService.deleteDocument(doc.id, token);

      // Remove from local state
      const updatedDocs = documents.filter((d) => d.id !== doc.id);
      setDocuments(updatedDocs);
      setFilteredDocuments(updatedDocs);

      toast({
        title: "Success",
        description: `"${doc.title}" has been deleted successfully.`,
      });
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
          <p className="text-muted-foreground">
            Manage your uploaded documents and search through their content
          </p>
        </div>
        <Button onClick={() => window.location.assign("/upload")}>
          <Plus className="mr-2 h-4 w-4" />
          Upload Document
        </Button>
      </div>

      {/* Search and filters */}
      <Card>
        <CardHeader>
          <CardTitle>Search Documents</CardTitle>
          <CardDescription>
            Find documents by title, content, or keywords
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <EnhancedSearchBar
              onSearch={handleSearch}
              placeholder="Search documents..."
            />

            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {filteredDocuments.length} documents
                </Badge>
                <Badge variant="outline">
                  {documents.filter((d) => d.isFavorite).length} favorites
                </Badge>
              </div>

              <div className="flex items-center gap-2">
                <Tabs
                  value={viewMode}
                  onValueChange={(v) => setViewMode(v as "grid" | "list")}
                >
                  <TabsList>
                    <TabsTrigger value="grid">
                      <Grid className="h-4 w-4" />
                    </TabsTrigger>
                    <TabsTrigger value="list">
                      <List className="h-4 w-4" />
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Documents grid/list */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      ) : filteredDocuments.length > 0 ? (
        viewMode === "grid" ? (
          <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {filteredDocuments.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onToggleFavorite={toggleFavorite}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {filteredDocuments.map((doc) => (
                  <div key={doc.id} className="p-4 hover:bg-accent">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="rounded-md bg-primary/10 p-3">
                          <FileText className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium">
                            {doc.title || doc.filename}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {doc.filename}
                          </p>
                          {doc.summary && (
                            <p className="text-sm mt-1 line-clamp-2">
                              {doc.summary}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleFavorite(doc)}
                          title={doc.isFavorite ? "Remove from favorites" : "Add to favorites"}
                        >
                          <Heart
                            className={`h-4 w-4 ${doc.isFavorite ? "fill-current text-accent" : "text-muted-foreground"}`}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(doc)}
                          className="hover:text-destructive"
                          title="Delete document"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() =>
                            window.location.assign(`/document/${doc.id}`)
                          }
                        >
                          View
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">
              {searchQuery ? "No documents found" : "No documents yet"}
            </h3>
            <p className="text-muted-foreground mb-4">
              {searchQuery
                ? "Try adjusting your search terms"
                : "Upload your first document to get started"}
            </p>
            {!searchQuery && (
              <Button onClick={() => window.location.assign("/upload")}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Document
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
