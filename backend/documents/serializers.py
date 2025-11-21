from rest_framework import serializers
from .models import Document, QueryHistory, SearchHistory, Conversation, ChatMessage, Tag


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ['id', 'name', 'color', 'created_at']


class DocumentSerializer(serializers.ModelSerializer):
    tags = TagSerializer(many=True, read_only=True)
    tag_ids = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Tag.objects.all(),
        source='tags',
        write_only=True,
        required=False
    )
    file_size_mb = serializers.SerializerMethodField()
    
    class Meta:
        model = Document
        fields = [
            'id', 'title', 'filename', 'summary', 'summary_generated_at', 
            'created_at', 'file_size', 'file_size_mb', 'tags', 'tag_ids', 
            'notes', 'clerk_user_id'
        ]
        read_only_fields = ['id', 'created_at', 'summary_generated_at']
    
    def get_file_size_mb(self, obj):
        if obj.file_size:
            return round(obj.file_size / (1024 * 1024), 2)
        return None


class DocumentSummarySerializer(serializers.Serializer):
    summary = serializers.CharField(read_only=True)
    generated_at = serializers.DateTimeField(read_only=True)


class QuerySerializer(serializers.Serializer):
    query = serializers.CharField(max_length=1000)
    document_ids = serializers.ListField(
        child=serializers.CharField(max_length=255),
        required=False,
        allow_empty=True
    )
    user_documents_only = serializers.BooleanField(required=False, default=False)  # type: ignore


class QueryResponseSerializer(serializers.Serializer):
    response = serializers.CharField()
    sources = serializers.ListField(
        child=serializers.DictField(),
        read_only=True
    )


class SearchSerializer(serializers.Serializer):
    query = serializers.CharField(max_length=500)
    limit = serializers.IntegerField(default=10, min_value=1, max_value=50)
    hybrid = serializers.BooleanField(required=False, default=False)
    rerank = serializers.BooleanField(required=False, default=False)
    tag_ids = serializers.ListField(
        child=serializers.UUIDField(),
        required=False,
        allow_empty=True
    )
    date_from = serializers.DateTimeField(required=False, allow_null=True)
    date_to = serializers.DateTimeField(required=False, allow_null=True)
    min_file_size = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    max_file_size = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    user_documents_only = serializers.BooleanField(required=False, default=False)


class SearchResultSerializer(serializers.Serializer):
    document = DocumentSerializer()
    score = serializers.FloatField()
    chunk_text = serializers.CharField()
    chunk_index = serializers.IntegerField()


class QueryHistorySerializer(serializers.ModelSerializer):
    
    class Meta:
        model = QueryHistory
        fields = ['id', 'query', 'response', 'document_ids', 'created_at']
        read_only_fields = ['id', 'created_at']


class SearchHistorySerializer(serializers.ModelSerializer):
    
    class Meta:
        model = SearchHistory
        fields = ['id', 'search_query', 'results_count', 'created_at']
        read_only_fields = ['id', 'created_at']


class ConversationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Conversation
        fields = ['id', 'clerk_user_id', 'title', 'created_at', 'updated_at']
        read_only_fields = ['id', 'clerk_user_id', 'created_at', 'updated_at']


class ChatMessageSerializer(serializers.ModelSerializer):

    class Meta:
        model = ChatMessage
        fields = ['id', 'conversation', 'role', 'content', 'citations', 'document_ids', 'created_at']
        read_only_fields = ['id', 'created_at']