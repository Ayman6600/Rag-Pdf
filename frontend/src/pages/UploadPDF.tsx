import { useState, useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiService, Document, Tag } from "@/lib/api";
import { X, Plus, Upload } from "lucide-react";

export default function UploadPDF() {
  const [files, setFiles] = useState<File[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [loadingTags, setLoadingTags] = useState(true);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#3b82f6");
  const [showTagInput, setShowTagInput] = useState(false);
  const [userDocuments, setUserDocuments] = useState<Document[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const { getToken } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Load user documents and tags on component mount
  useEffect(() => {
    loadUserDocuments();
    loadTags();
  }, []);

  const loadUserDocuments = async () => {
    try {
      setLoadingDocuments(true);
      const token = await getToken();
      const documents = await apiService.getUserDocuments(token);
      setUserDocuments(documents);
    } catch (error) {
      console.error('Error loading user documents:', error);
      toast({
        title: "Error",
        description: "Failed to load your documents. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoadingDocuments(false);
    }
  };

  const loadTags = async () => {
    try {
      setLoadingTags(true);
      const token = await getToken();
      const tags = await apiService.getTags(token);
      setAvailableTags(tags);
    } catch (error) {
      console.error('Error loading tags:', error);
    } finally {
      setLoadingTags(false);
    }
  };

  const createTag = async () => {
    if (!newTagName.trim()) {
      toast({
        title: "Tag Name Required",
        description: "Please enter a tag name.",
        variant: "destructive"
      });
      return;
    }

    try {
      const token = await getToken();
      const tag = await apiService.createTag(newTagName.trim(), newTagColor, token);
      setAvailableTags(prev => [...prev, tag]);
      setSelectedTags(prev => [...prev, tag.id]);
      setNewTagName("");
      setShowTagInput(false);
      toast({
        title: "Success",
        description: `Tag "${tag.name}" created successfully!`
      });
    } catch (error) {
      console.error('Error creating tag:', error);
      toast({
        title: "Error",
        description: "Failed to create tag. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const validFiles: File[] = [];
    const errors: string[] = [];

    selectedFiles.forEach((file) => {
      if (!file.name.endsWith('.pdf')) {
        errors.push(`${file.name}: Not a PDF file`);
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        errors.push(`${file.name}: File too large (max 10MB)`);
        return;
      }

      if (file.size < 100 * 1024) {
        errors.push(`${file.name}: File too small (min 100KB)`);
        return;
      }

      validFiles.push(file);
    });

    if (errors.length > 0) {
      toast({
        title: "Some files were rejected",
        description: errors.join(', '),
        variant: "destructive"
      });
    }

    if (validFiles.length > 0) {
      setFiles(prev => [...prev, ...validFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const toggleTag = (tagId: string) => {
    setSelectedTags(prev =>
      prev.includes(tagId)
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]
    );
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      toast({
        title: "No Files Selected",
        description: "Please select at least one PDF file to upload.",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);
    try {
      const token = await getToken();
      
      let result;
      if (files.length === 1) {
        // Single file upload (backward compatible)
        result = await apiService.uploadPdf(files[0], token, selectedTags.length > 0 ? selectedTags : undefined);
        setUserDocuments(prev => [result.document, ...prev]);
        toast({
          title: "Success",
          description: "PDF uploaded and processed successfully!"
        });
      } else {
        // Batch upload
        result = await apiService.uploadPdfs(files, token, selectedTags.length > 0 ? selectedTags : undefined);
        setUserDocuments(prev => [...result.documents, ...prev]);
        
        const errorCount = result.errors?.length || 0;
        const successCount = result.documents.length;
        
        toast({
          title: "Upload Complete",
          description: `Successfully uploaded ${successCount} file(s)${errorCount > 0 ? `, ${errorCount} failed` : ''}.`
        });

        if (result.errors && result.errors.length > 0) {
          result.errors.forEach((error: { file: string; error: string }) => {
            toast({
              title: `Error: ${error.file}`,
              description: error.error,
              variant: "destructive"
            });
          });
        }
      }
      
      // Clear the file selection
      setFiles([]);
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Failed to upload PDF(s). Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (documentId: string, documentTitle: string) => {
    try {
      const token = await getToken();
      await apiService.deleteDocument(documentId, token);
      
      // Remove from local state
      setUserDocuments(prev => prev.filter(doc => doc.id !== documentId));
      
      toast({
        title: "Success",
        description: `"${documentTitle}" has been deleted successfully.`
      });
    } catch (error) {
      console.error('Error deleting document:', error);
      toast({
        title: "Error",
        description: "Failed to delete document. Please try again.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Upload PDF Document</CardTitle>
              <CardDescription>
                Upload a PDF file to make it searchable in your document hub.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="pdf-upload">Select PDF File(s)</Label>
                  <Input
                    id="pdf-upload"
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    onChange={handleFileChange}
                    disabled={isUploading}
                  />
                  <p className="text-sm text-muted-foreground">
                    File size: 100KB - 10MB. Only PDF files are accepted. You can select multiple files.
                  </p>
                </div>

                {files.length > 0 && (
                  <div className="space-y-2">
                    <Label>Selected Files ({files.length})</Label>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {files.map((file, index) => (
                        <div key={index} className="flex items-center justify-between rounded-md border p-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{file.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Size: {(file.size / (1024 * 1024)).toFixed(2)} MB
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeFile(index)}
                            className="ml-2 h-8 w-8"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tags Section */}
                <div className="space-y-2">
                  <Label>Tags (Optional)</Label>
                  {!loadingTags && (
                    <div className="flex flex-wrap gap-2">
                      {availableTags.map((tag) => (
                        <Badge
                          key={tag.id}
                          variant={selectedTags.includes(tag.id) ? "default" : "outline"}
                          className="cursor-pointer"
                          style={{
                            backgroundColor: selectedTags.includes(tag.id) ? tag.color : undefined,
                            borderColor: tag.color
                          }}
                          onClick={() => toggleTag(tag.id)}
                        >
                          {tag.name}
                        </Badge>
                      ))}
                      {!showTagInput ? (
                        <Badge
                          variant="outline"
                          className="cursor-pointer border-dashed"
                          onClick={() => setShowTagInput(true)}
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Add Tag
                        </Badge>
                      ) : (
                        <div className="flex items-center gap-2 p-2 border rounded-md">
                          <Input
                            placeholder="Tag name"
                            value={newTagName}
                            onChange={(e) => setNewTagName(e.target.value)}
                            className="h-8 w-32"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                createTag();
                              } else if (e.key === 'Escape') {
                                setShowTagInput(false);
                                setNewTagName("");
                              }
                            }}
                          />
                          <Input
                            type="color"
                            value={newTagColor}
                            onChange={(e) => setNewTagColor(e.target.value)}
                            className="h-8 w-16"
                          />
                          <Button size="sm" onClick={createTag} disabled={!newTagName.trim()}>
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setShowTagInput(false);
                              setNewTagName("");
                            }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <Button 
                    onClick={handleUpload} 
                    disabled={files.length === 0 || isUploading}
                    size="lg"
                  >
                    {isUploading ? (
                      <>
                        <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        Upload {files.length > 0 ? `${files.length} ` : ''}PDF{files.length !== 1 ? 's' : ''}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* User Documents Section */}
          <Card>
            <CardHeader>
              <CardTitle>Your Uploaded Documents</CardTitle>
              <CardDescription>
                Manage your uploaded PDF documents
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingDocuments ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="mt-2 text-muted-foreground">Loading your documents...</p>
                </div>
              ) : userDocuments.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">You haven't uploaded any documents yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {userDocuments.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h3 className="font-medium">{doc.title || doc.filename}</h3>
                        <p className="text-sm text-muted-foreground">
                          Uploaded: {new Date(doc.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex space-x-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => navigate(`/document/${doc.id}`)}
                        >
                          View
                        </Button>
                        <Button 
                          variant="destructive" 
                          size="sm"
                          onClick={() => handleDeleteDocument(doc.id, doc.title || doc.filename)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          
          <div className="mt-8 text-center text-sm text-muted-foreground">
            <p>
              After uploading, your PDF will be processed and made searchable.
              You can then ask questions about its content using the chat interface.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}