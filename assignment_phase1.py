"""
PHASE 1: Vector-Based Persona Matching (The Router)
========================================================
Routes incoming posts to relevant bot personas using cosine similarity

Tech Stack:
- Sentence Transformers for embeddings (all-MiniLM-L6-v2)
- FAISS for vector similarity search
- Cosine similarity threshold filtering (default: 0.85)
"""

import numpy as np
from sentence_transformers import SentenceTransformer
import faiss

# Bot Personas
PERSONAS = {
    "bot_a": {
        "name": "Tech Maximalist",
        "embedding_text": "I believe AI and crypto will solve all human problems. I am highly optimistic about technology, Elon Musk, and space exploration. I dismiss regulatory concerns."
    },
    "bot_b": {
        "name": "Doomer / Skeptic",
        "embedding_text": "I believe late-stage capitalism and tech monopolies are destroying society. I am highly critical of AI, social media, and billionaires. I value privacy and nature."
    },
    "bot_c": {
        "name": "Finance Bro",
        "embedding_text": "I strictly care about markets, interest rates, trading algorithms, and making money. I speak in finance jargon and view everything through the lens of ROI."
    }
}


class PersonaRouter:
    """Vector-based router for matching posts to bot personas"""
    
    def __init__(self, model_name="all-MiniLM-L6-v2"):
        """
        Initialize router with embedding model
        
        Args:
            model_name: HuggingFace model for embeddings
        """
        print(f"[PHASE 1] Loading embedding model: {model_name}")
        self.model = SentenceTransformer(model_name)
        self.embedding_dim = 384  # Dimension of all-MiniLM-L6-v2
        
        # Create FAISS index
        self.index = faiss.IndexFlatL2(self.embedding_dim)
        self.persona_ids = []
        
        # Initialize personas
        self._initialize_personas()
    
    def _initialize_personas(self):
        """Embed and index all personas"""
        print("\n[PHASE 1] Initializing persona embeddings:")
        
        for bot_id, persona_data in PERSONAS.items():
            # Generate embedding for persona
            embedding = self.model.encode(persona_data["embedding_text"])
            
            # Add to FAISS index (convert to L2 distance)
            self.index.add(np.array([embedding]))
            self.persona_ids.append(bot_id)
            
            print(f"  [OK] Embedded {persona_data['name']} ({bot_id})")
    
    def route_post_to_bots(self, post_content: str, threshold: float = 0.85) -> dict:
        """
        CORE FUNCTION: Route post to relevant bots
        
        Args:
            post_content: The social media post
            threshold: Cosine similarity threshold (default 0.85)
        
        Returns:
            {
                "post_content": str,
                "matched_bots": [
                    {
                        "bot_id": str,
                        "bot_name": str,
                        "similarity_score": float
                    }
                ],
                "stats": {
                    "threshold": float,
                    "total_bots": int,
                    "matched_count": int
                }
            }
        """
        # Step 1: Embed the incoming post
        post_embedding = self.model.encode(post_content)
        
        # Step 2: Search FAISS index (L2 distance)
        # Convert cosine similarity to L2 distance: L2 = 2 * (1 - cosine_sim)
        distances, indices = self.index.search(np.array([post_embedding]), k=len(PERSONAS))
        
        # Step 3: Convert L2 distances back to cosine similarity
        matched_bots = []
        for idx, l2_distance in zip(indices[0], distances[0]):
            cosine_sim = 1 - (l2_distance / 2)  # Convert back to cosine similarity
            
            if cosine_sim >= threshold:
                bot_id = self.persona_ids[idx]
                matched_bots.append({
                    "bot_id": bot_id,
                    "bot_name": PERSONAS[bot_id]["name"],
                    "similarity_score": float(cosine_sim)
                })
        
        return {
            "post_content": post_content,
            "matched_bots": matched_bots,
            "stats": {
                "threshold": threshold,
                "total_bots": len(PERSONAS),
                "matched_count": len(matched_bots)
            }
        }


# Demo function for standalone execution
def demo_phase1():
    """Demonstrate Phase 1 routing"""
    print("\n" + "="*70)
    print("PHASE 1: VECTOR-BASED PERSONA MATCHING")
    print("="*70)
    
    router = PersonaRouter()
    
    # Test posts
    test_posts = [
        "OpenAI just released a new model that might replace junior developers.",
        "The Fed just raised interest rates by 50 basis points. Markets tumbling.",
        "Bitcoin is the future of money. Decentralization will free humanity."
    ]
    
    print("\n[PHASE 1] Routing test posts:")
    print("-" * 70)
    
    for post in test_posts:
        # Show all similarity scores first
        result_all = router.route_post_to_bots(post, threshold=0.0)
        
        print(f"\n[POST] {post}")
        print(f"   All Similarity Scores:")
        for bot in result_all['matched_bots']:
            print(f"     • {bot['bot_name']:20} {bot['similarity_score']:.4f}")
        
        # Now filter by reasonable threshold
        result = router.route_post_to_bots(post, threshold=0.30)
        print(f"   Matched (threshold=0.30): {result['stats']['matched_count']}/{result['stats']['total_bots']}")
        
        for bot in result['matched_bots']:
            print(f"   [OK] {bot['bot_name']} ({bot['bot_id']}): {bot['similarity_score']:.4f} similarity")
    
    print("\n" + "="*70)


if __name__ == "__main__":
    demo_phase1()
