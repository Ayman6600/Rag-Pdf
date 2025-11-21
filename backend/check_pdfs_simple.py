#!/usr/bin/env python
"""
Simple script to check PDF upload status - doesn't import ChromaDB.
"""
import os
import sys
import django
import hashlib
from pathlib import Path

# Setup Django
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'rag_backend.settings')
django.setup()

from django.conf import settings
from documents.models import Document, DocumentChunk

def get_file_hash(file_path):
    """Generate MD5 hash of file"""
    with open(file_path, 'rb') as f:
        return hashlib.md5(f.read()).hexdigest()

def main():
    print("=" * 60)
    print("PDF Upload Status Checker")
    print("=" * 60)
    print()
    
    # Get PDFs directory
    pdfs_path = Path(settings.PDFS_PATH)
    print(f"Scanning directory: {pdfs_path}")
    print()
    
    if not pdfs_path.exists():
        print(f"❌ Directory does not exist: {pdfs_path}")
        return
    
    # Find all PDF files
    pdf_files = list(pdfs_path.rglob("*.pdf"))
    
    if not pdf_files:
        print("❌ No PDF files found")
        return
    
    print(f"📄 Found {len(pdf_files)} PDF file(s)")
    print()
    
    # Get all existing documents
    existing_documents = Document.objects.all()
    existing_ids = {doc.id for doc in existing_documents}
    
    print(f"📊 Database status:")
    print(f"   Total documents in database: {existing_documents.count()}")
    print()
    
    # Check each PDF
    already_uploaded = []
    missing_pdfs = []
    
    for pdf_file in pdf_files:
        try:
            document_id = get_file_hash(pdf_file)
            
            if document_id in existing_ids:
                doc = Document.objects.get(id=document_id)
                chunk_count = DocumentChunk.objects.filter(document=doc).count()
                already_uploaded.append((pdf_file.name, doc.title, chunk_count))
                print(f"✅ {pdf_file.name}")
                print(f"   Title: {doc.title}")
                print(f"   Chunks: {chunk_count}")
                print()
            else:
                missing_pdfs.append((pdf_file.name, document_id))
                print(f"❌ {pdf_file.name} - NOT UPLOADED")
                print()
        except Exception as e:
            print(f"⚠️  {pdf_file.name} - Error: {str(e)}")
            print()
    
    # Summary
    print("=" * 60)
    print("Summary")
    print("=" * 60)
    print(f"✅ Already uploaded: {len(already_uploaded)}")
    print(f"❌ Missing (need upload): {len(missing_pdfs)}")
    print()
    
    if missing_pdfs:
        print("Missing PDFs:")
        for name, doc_id in missing_pdfs:
            print(f"  - {name}")
        print()
        print("To upload missing PDFs:")
        print("  1. Add ChromaDB Cloud credentials to .env file:")
        print("     CHROMA_API_KEY=ck-C7FfqG6ZFy2BaHNcKnVKvuBiC1EaJJwY82GJvmfbSsUF")
        print("     CHROMA_TENANT=553fa8ee-cf19-485f-ad79-265bb471d09d")
        print("     CHROMA_DATABASE=Rag-pdf")
        print()
        print("  2. Then run:")
        print("     python manage.py ingest_pdfs")
    else:
        print("🎉 All PDFs are already uploaded!")

if __name__ == "__main__":
    main()

