import { useState, useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import { DocumentCard, Document } from "@/components/DocumentCard";
import { Heart } from "lucide-react";
import { apiService } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function Favorites() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const { getToken } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    loadFavorites();
  }, []);

  const loadFavorites = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      const favorites = await apiService.getFavorites(token || undefined);
      const formattedDocs = favorites.map((fav) => ({
        id: fav.document.id,
        title: fav.document.title || fav.document.filename,
        summary: fav.document.summary || "No summary available",
        isFavorite: true,
      }));
      setDocuments(formattedDocs);
    } catch (error) {
      console.error('Error loading favorites:', error);
      toast({
        title: "Error",
        description: "Failed to load favorites. Please sign in to view your favorites.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFavorite = async (doc: Document) => {
    try {
      const token = await getToken();
      await apiService.removeFavorite(doc.id, token || undefined);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      
      toast({
        title: "Removed from Favorites",
        description: `"${doc.title}" has been removed from your favorites.`,
      });
    } catch (error) {
      console.error('Error removing favorite:', error);
      toast({
        title: "Error",
        description: "Failed to remove from favorites. Please sign in to manage favorites.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-2xl bg-accent-glow/20">
          <Heart className="h-7 w-7 text-accent-glow fill-accent-glow" />
        </div>
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-text-primary">Favorite Documents</h1>
          <p className="text-text-secondary">Your saved documents for quick access</p>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-3 border-accent-primary border-t-transparent mx-auto mb-4"></div>
          <p className="text-text-secondary font-medium">Loading favorites...</p>
        </div>
      ) : documents.length === 0 ? (
        <div className="text-center py-20 animate-fade-in">
          <div className="rounded-2xl bg-accent-glow/10 p-8 w-fit mx-auto mb-6">
            <Heart className="h-20 w-20 text-accent-glow/50" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-3">No favorites yet</h2>
          <p className="text-text-secondary max-w-md mx-auto">
            Start favoriting documents to see them here for quick access
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {documents.map((doc, index) => (
            <div 
              key={doc.id}
              className="animate-scale-in"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <DocumentCard
                document={doc}
                onToggleFavorite={handleToggleFavorite}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
