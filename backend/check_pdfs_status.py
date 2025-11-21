#!/usr/bin/env python
"""
Quick script to check PDF upload status without importing ChromaDB.
Run this to see which PDFs are uploaded and which are missing.
"""
import os
import sys
import django
from pathlib import Path

# Setup Django
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'rag_backend.settings')
django.setup()

from django.conf import settings
from documents.models import Document
from documents.services.pdf_service import PDFService

def main():
    print("=" * 60)
    print("PDF Upload Status Checker")
    print("=" * 60)
    print()
    
    # Get PDFs directory
    pdfs_path = settings.PDFS_PATH
    print(f"Scanning directory: {pdfs_path}")
    print()
    
    # Initialize PDF service
    pdf_service = PDFService(pdfs_path)
    
    # Find all PDF files
    pdf_files = pdf_service.find_pdf_files()
    
    if not pdf_files:
        print("❌ No PDF files found in the specified directory")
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
            document_id = pdf_service.get_file_hash(pdf_file)
            
            if document_id in existing_ids:
                doc = Document.objects.get(id=document_id)
                already_uploaded.append((pdf_file.name, doc.title))
                print(f"✅ {pdf_file.name}")
                print(f"   Title: {doc.title}")
                print(f"   Chunks: {doc.chunks.count()}")
                print()
            else:
                missing_pdfs.append(pdf_file.name)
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
        print("To upload missing PDFs, run:")
        print("  python manage.py ingest_pdfs")
        print()
        print("Or with ChromaDB Cloud credentials:")
        print("  CHROMA_API_KEY=... CHROMA_TENANT=... CHROMA_DATABASE=... python manage.py ingest_pdfs")
    else:
        print("🎉 All PDFs are already uploaded!")

if __name__ == "__main__":
    main()

