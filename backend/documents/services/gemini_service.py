from google.generativeai.generative_models import GenerativeModel


import os
import google.generativeai as genai
from typing import List, Dict, Optional
import logging

logger = logging.getLogger(__name__)


class GeminiService:
    
    def __init__(self, api_key: str):
        self.api_key = api_key or ""
        if not self.api_key:
            # Allow initialization without API key for testing, but warn
            logger.warning("GEMINI_API_KEY not set. Some features may not work.")
        
        # Configure Gemini only if API key is provided
        if self.api_key:
            genai.configure(api_key=self.api_key)
            # Try gemini-2.5-flash first, with fallbacks
            try:
                self.model: GenerativeModel = genai.GenerativeModel('gemini-2.5-flash')
                logger.info("Using Gemini model: gemini-2.5-flash")
            except Exception as e:
                logger.warning(f"gemini-2.5-flash not available: {e}, trying fallback models...")
                # Fallback to gemini-1.5-flash (more stable)
                try:
                    self.model: GenerativeModel = genai.GenerativeModel('gemini-1.5-flash')
                    logger.info("Using Gemini model: gemini-1.5-flash")
                except Exception:
                    # Try gemini-1.5-pro as last resort
                    try:
                        self.model: GenerativeModel = genai.GenerativeModel('gemini-1.5-pro')
                        logger.info("Using Gemini model: gemini-1.5-pro")
                    except Exception as e2:
                        logger.error(f"Failed to initialize any Gemini model: {e2}")
                        self.model = None
        else:
            self.model = None
    
    def generate_summary(self, text: str, title: str = "", max_length: int = 1000) -> str:
        try:
            title_context = f"Document: {title}\n\n" if title else ""
            prompt = f"""
            Please provide a concise summary of the following text. 
            The summary should be no more than {max_length} characters and capture the main points.
            Focus on the key topics, findings, and conclusions in the document.
            
            {title_context}Text:
            {text[:8000]}
            """
            
            if not self.model:
                return "Unable to generate summary: AI service is not configured."
            
            response = self.model.generate_content(prompt)
            summary = response.text.strip()
            
            # Truncate if too long
            if len(summary) > max_length:
                summary = summary[:max_length] + "..."
            
            logger.info(f"Generated summary of {len(summary)} characters")
            return summary
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Error generating summary: {error_msg}")
            
            # Provide more specific error messages
            if "429" in error_msg or "quota" in error_msg.lower() or "rate limit" in error_msg.lower() or "exceeded" in error_msg.lower():
                return "Unable to generate summary: AI service rate limit/quota reached. Please wait and try again later, or check your Google AI Studio quota."
            elif "401" in error_msg or "unauthorized" in error_msg.lower() or "invalid" in error_msg.lower():
                return "Unable to generate summary: Authentication error. Please verify your Gemini API key."
            else:
                return f"Unable to generate summary: {error_msg[:100]}"
    
    def answer_question(self, question: str, context_chunks: List[Dict]) -> str:
        try:
            # Prepare context from chunks
            context_text = "\n\n".join([
                f"Document {chunk['metadata']['document_id']} (Chunk {chunk['metadata']['chunk_index']}):\n{chunk['text']}"
                for chunk in context_chunks
            ])
            
            prompt = f"""
            You are a helpful assistant that answers questions based on provided document context.
            Use ONLY the information from the context below to answer the question.
            If the answer cannot be found in the provided context, say "I cannot find relevant information in the provided documents."
            
            Context:
            {context_text[:6000]}
            
            Question: {question}
            
            Answer:
            """
            
            if not self.model:
                return "⚠️ The AI service is not configured. Please check the API key settings."
            
            response = self.model.generate_content(prompt)
            answer = response.text.strip()
            
            logger.info(f"Generated answer for question: {question[:50]}...")
            return answer
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Error generating answer: {error_msg}")
            
            # Provide more specific error messages
            if "429" in error_msg or "quota" in error_msg.lower() or "rate limit" in error_msg.lower() or "exceeded" in error_msg.lower():
                return "⚠️ The AI service has reached its rate limit or quota. Please:\n1. Wait a few minutes and try again\n2. Check your Google AI Studio quota: https://aistudio.google.com/app/apikey\n3. Consider upgrading your plan if needed"
            elif "401" in error_msg or "unauthorized" in error_msg.lower() or "api key" in error_msg.lower() or "invalid" in error_msg.lower():
                return "⚠️ There's an authentication issue with the AI service. Please verify your Gemini API key is correct in the backend/.env file."
            elif "model" in error_msg.lower() or "not found" in error_msg.lower():
                return "⚠️ The AI model is currently unavailable. Please try again later."
            else:
                return f"⚠️ Error: {error_msg[:150]}. Please try again or contact support if the issue persists."
    
    def search_and_answer(self, query: str, context_chunks: List[Dict]) -> Dict:
        try:
            # Prepare context
            context_text = "\n\n".join([
                f"Source {i+1} (Document ID: {chunk['metadata']['document_id']}, Chunk: {chunk['metadata']['chunk_index']}):\n{chunk['text']}"
                for i, chunk in enumerate(context_chunks)
            ])
            
            prompt = f"""
            Based on the following search results, please provide a comprehensive answer to the user's query.
            Include relevant information from the sources and cite which sources you're using.
            
            Sources:
            {context_text[:6000]}
            
            Query: {query}
            
            Please provide:
            1. A direct answer to the query
            2. Supporting information from the sources
            3. Source references
            
            Response:
            """
            
            if not self.model:
                return {
                    'answer': "⚠️ The AI service is not configured. Please check the API key settings.",
                    'sources': [],
                    'query': query
                }
            
            response = self.model.generate_content(prompt)
            answer = response.text.strip()
            
            # Extract sources
            sources = []
            for i, chunk in enumerate(context_chunks):
                sources.append({
                    'document_id': chunk['metadata']['document_id'],
                    'chunk_index': chunk['metadata']['chunk_index'],
                    'score': chunk.get('score', 0),
                    'text_preview': chunk['text'][:200] + "..." if len(chunk['text']) > 200 else chunk['text'],
                    'semantic_score': chunk.get('semantic_score'),
                    'keyword_score': chunk.get('keyword_score'),
                    'tfidf_score': chunk.get('tfidf_score')
                })
            
            return {
                'answer': answer,
                'sources': sources,
                'query': query
            }
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Error in search and answer: {error_msg}")
            
            # Provide more specific error messages
            if "429" in error_msg or "quota" in error_msg.lower() or "rate limit" in error_msg.lower() or "exceeded" in error_msg.lower():
                answer = "⚠️ The AI service has reached its rate limit or quota. Please:\n1. Wait a few minutes and try again\n2. Check your Google AI Studio quota: https://aistudio.google.com/app/apikey\n3. Consider upgrading your plan if needed"
            elif "401" in error_msg or "unauthorized" in error_msg.lower() or "api key" in error_msg.lower() or "invalid" in error_msg.lower():
                answer = "⚠️ There's an authentication issue with the AI service. Please verify your Gemini API key is correct in the backend/.env file."
            elif "model" in error_msg.lower() or "not found" in error_msg.lower():
                answer = "⚠️ The AI model is currently unavailable. Please try again later."
            else:
                answer = f"⚠️ Error: {error_msg[:150]}. Please try again or contact support if the issue persists."
            
            return {
                'answer': answer,
                'sources': [],
                'query': query
            }
    
    def generate_text(self, prompt: str, max_tokens: int = 1000) -> str:
        """
        Generate text using the Gemini model with a custom prompt.
        
        Args:
            prompt (str): The prompt to send to the model
            max_tokens (int): Maximum number of tokens to generate
            
        Returns:
            str: The generated text
        """
        try:
            response = self.model.generate_content(
                prompt,
                generation_config=dict(
                    max_output_tokens=max_tokens,
                    temperature=0.7,
                    top_p=0.8,
                    top_k=40
                )
            )
            
            result = response.text.strip()
            logger.info(f"Generated text response of {len(result)} characters")
            return result
            
        except Exception as e:
            logger.error(f"Error generating text: {str(e)}")
            raise
