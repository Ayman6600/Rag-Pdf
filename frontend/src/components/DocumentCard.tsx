import { FileText, Heart, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

export interface Document {
  id: string;
  title: string;
  summary: string;
  isFavorite?: boolean;
}

interface DocumentCardProps {
  document: Document;
  onOpen?: (doc: Document) => void;
  onToggleFavorite?: (doc: Document) => void;
  onDelete?: (doc: Document) => void;
}

export function DocumentCard({
  document,
  onOpen,
  onToggleFavorite,
  onDelete,
}: DocumentCardProps) {
  const [isFavorite, setIsFavorite] = useState(document.isFavorite || false);
  const navigate = useNavigate();

  const handleFavoriteToggle = () => {
    setIsFavorite(!isFavorite);
    onToggleFavorite?.(document);
  };

  const handleDelete = () => {
    if (
      window.confirm(
        `Are you sure you want to delete "${document.title}"? This action cannot be undone.`
      )
    ) {
      onDelete?.(document);
    }
  };

  return (
    <Card className="hover-lift group h-full flex flex-col">
      <CardHeader className="flex-shrink-0">
        <div className="flex items-start justify-between">
          <FileText className="h-8 w-8 text-primary mb-2" />
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleFavoriteToggle}
              className="h-8 w-8"
              title={isFavorite ? "Remove from favorites" : "Add to favorites"}
            >
              <Heart
                className={`h-4 w-4 ${
                  isFavorite
                    ? "fill-accent text-accent"
                    : "text-muted-foreground"
                }`}
              />
            </Button>
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleDelete}
                className="h-8 w-8 hover:text-destructive"
                title="Delete document"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        <CardTitle className="line-clamp-1">{document.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-grow">
        <p className="text-sm text-muted-foreground line-clamp-3">
          {document.summary}
        </p>
      </CardContent>
      <CardFooter className="flex gap-2 mt-auto">
        <Button
          variant="default"
          className="flex-1"
          onClick={() => navigate(`/document/${document.id}`)}
        >
          Open
        </Button>
      </CardFooter>
    </Card>
  );
}
