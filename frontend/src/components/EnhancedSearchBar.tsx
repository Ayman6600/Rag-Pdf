import { Search, Settings } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState, useCallback, useEffect, useRef } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface EnhancedSearchBarProps {
  onSearch?: (query: string, hybrid: boolean, rerank: boolean) => void;
  placeholder?: string;
  defaultValue?: string;
}

export function EnhancedSearchBar({
  onSearch,
  placeholder = "Search documents...",
  defaultValue = "",
}: EnhancedSearchBarProps) {
  const [query, setQuery] = useState(defaultValue);
  const [hybrid, setHybrid] = useState(false);
  const [rerank, setRerank] = useState(false);
  const onSearchRef = useRef(onSearch);

  // Update the ref when onSearch changes
  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length >= 2) {
      onSearchRef.current?.(query, hybrid, rerank);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  const toggleHybrid = () => {
    setHybrid(!hybrid);
  };

  const toggleRerank = () => {
    setRerank(!rerank);
  };

  return (
    <div className="w-full flex justify-center">
      <form onSubmit={handleSubmit} className="w-full max-w-2xl">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder={placeholder}
            value={query}
            onChange={handleInputChange}
            className="pl-12 h-14 text-lg bg-card border-border shadow-md hover:shadow-lg transition-shadow w-full pr-32"
          />

          <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-2">
            <Button
              type="submit"
              className="h-10 px-4"
              disabled={query.trim().length < 2}
            >
              Search
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="h-10 w-10">
                  <Settings className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80">
                <div className="space-y-4">
                  <h4 className="font-medium leading-none">Search Options</h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="hybrid-search"
                        className="flex items-center gap-2"
                      >
                        Hybrid Search
                      </Label>
                      <Switch
                        id="hybrid-search"
                        checked={hybrid}
                        onCheckedChange={toggleHybrid}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Combine semantic and keyword search for better results
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="rerank"
                        className="flex items-center gap-2"
                      >
                        AI Re-ranking
                      </Label>
                      <Switch
                        id="rerank"
                        checked={rerank}
                        onCheckedChange={toggleRerank}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Use AI to re-rank results for better relevance
                    </p>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {(hybrid || rerank) && (
          <div className="flex gap-2 mt-2 flex-wrap">
            {hybrid && (
              <span className="inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
                Hybrid Search
              </span>
            )}
            {rerank && (
              <span className="inline-flex items-center rounded-full bg-purple-100 px-3 py-1 text-xs font-medium text-purple-800">
                AI Re-ranking
              </span>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
