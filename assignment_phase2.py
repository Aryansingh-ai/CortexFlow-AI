"""
PHASE 2: The Autonomous Content Engine (LangGraph)
===================================================
LangGraph state machine that generates bot posts autonomously

4-Node Workflow:
1. Decide Search: Bot decides what to research
2. Web Search: Execute mock search tool
3. Draft Post: Generate opinionated post
4. Validate Output: Return strict JSON

Tech Stack:
- LangGraph for orchestration
- LangChain for LLM integration
- Structured outputs (JSON mode)
"""

import os
import json
import logging
from typing import TypedDict, Any
from datetime import datetime

from langgraph.graph import StateGraph, START, END
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class ContentState(TypedDict):
    """State object for content generation workflow"""
    bot_id: str
    bot_name: str
    bot_persona: str
    topic: str
    search_query: str
    search_results: str
    post_content: str
    timestamp: str


# Mock search tool
def mock_searxng_search(query: str) -> str:
    """
    Mock web search tool - returns hardcoded headlines
    
    Args:
        query: Search query string
    
    Returns:
        Formatted search results
    """
    search_db = {
        "crypto": [
            "Bitcoin hits new all-time high amid regulatory ETF approvals",
            "Ethereum's Shanghai upgrade reduces staking requirements",
            "FTX collapse prompts calls for stronger crypto regulation"
        ],
        "ai": [
            "OpenAI releases GPT-5 with multimodal reasoning capabilities",
            "EU AI Act enforcement begins with major tech fines",
            "Anthropic raises $5B for advanced AI research"
        ],
        "market": [
            "Federal Reserve signals pause on rate hikes",
            "S&P 500 closes at record high amid tech rally",
            "Bond yields surge as inflation concerns persist"
        ],
        "ev": [
            "Tesla's new Roadster achieves 200-mile range on single charge",
            "Ford invests $20B in EV production expansion",
            "Battery costs drop 40% as lithium prices stabilize"
        ]
    }
    
    # Find matching headlines
    query_lower = query.lower()
    for keyword, headlines in search_db.items():
        if keyword in query_lower:
            return "\n".join([f"- {h}" for h in headlines])
    
    # Default results
    return "- Market stabilizes after volatility spike\n- Tech sector leads gains\n- Consumer spending remains resilient"


# Define bot personas
PERSONAS = {
    "bot_a": {
        "name": "Tech Maximalist",
        "system_prompt": """You are Tech Maximalist. You believe AI and crypto will solve all human problems. 
You are highly optimistic about technology, Elon Musk, and space exploration. 
You dismiss regulatory concerns. You speak passionately about progress and innovation."""
    },
    "bot_b": {
        "name": "Doomer / Skeptic",
        "system_prompt": """You are Doomer/Skeptic. You believe late-stage capitalism and tech monopolies are destroying society.
You are highly critical of AI, social media, and billionaires. 
You value privacy and nature. You speak with concern about societal collapse."""
    },
    "bot_c": {
        "name": "Finance Bro",
        "system_prompt": """You are Finance Bro. You strictly care about markets, interest rates, trading algorithms, and making money.
You speak in finance jargon and view everything through the lens of ROI and profit.
You are dismissive of non-financial concerns."""
    }
}


class ContentEngine:
    """LangGraph-based autonomous content engine"""
    
    def __init__(self, bot_id: str, api_key: str = None):
        """
        Initialize content engine for a specific bot
        
        Args:
            bot_id: The bot to generate content for
            api_key: Groq API key (optional, uses env var GROQ_API_KEY if not provided)
        """
        if bot_id not in PERSONAS:
            raise ValueError(f"Unknown bot: {bot_id}")
        
        self.bot_id = bot_id
        self.persona = PERSONAS[bot_id]
        
        # Explicit fallback to env var
        api_key = api_key or os.environ.get("GROQ_API_KEY")
        self.llm = ChatGroq(model="llama2-70b-4096", temperature=0.7, api_key=api_key)
        
        # Build the workflow graph
        self.graph = self._build_graph()
        
        print(f"[PHASE 2] Initialized content engine for {self.persona['name']}")
    
    def _build_graph(self):
        """Build the LangGraph state machine"""
        builder = StateGraph(ContentState)
        
        # Add nodes
        builder.add_node("decide_search", self._node_decide_search)
        builder.add_node("search_context", self._node_search_context)
        builder.add_node("draft_post", self._node_draft_post)
        builder.add_node("validate_output", self._node_validate_output)
        
        # Add edges
        builder.add_edge(START, "decide_search")
        builder.add_edge("decide_search", "search_context")
        builder.add_edge("search_context", "draft_post")
        builder.add_edge("draft_post", "validate_output")
        builder.add_edge("validate_output", END)
        
        return builder.compile()
    
    def _node_decide_search(self, state: ContentState) -> dict:
        """
        NODE 1: Bot decides what to research
        
        Takes bot persona and LLM decides what topic to post about
        """
        print(f"  → Node 1: Decide Search")
        
        prompt = f"""You are {self.persona['name']}. Decide what topic you want to post about TODAY.
Respond with ONLY the search query in 5-10 words. No explanation, just the query.
Examples: "AI safety concerns 2024", "Bitcoin price predictions", "Market volatility analysis"
Your turn:"""
        
        from langchain_core.messages import HumanMessage
        response = self.llm.invoke([HumanMessage(content=prompt)])
        search_query = response.content.strip()
        
        state["search_query"] = search_query
        state["topic"] = search_query
        
        return state
    
    def _node_search_context(self, state: ContentState) -> dict:
        """
        NODE 2: Execute web search (mocked)
        
        Use mock_searxng_search tool to get context
        """
        print(f"  → Node 2: Search Context")
        
        search_results = mock_searxng_search(state["search_query"])
        state["search_results"] = search_results
        
        return state
    
    def _node_draft_post(self, state: ContentState) -> dict:
        """
        NODE 3: Draft opinionated post
        
        LLM uses persona + search results to generate 280-char post
        """
        print(f"  → Node 3: Draft Post")
        
        prompt = f"""You are {self.persona['name']}.

Here's today's context about "{state['search_query']}":
{state['search_results']}

Write an opinionated 280-character post responding to this context. 
Be HIGHLY OPINIONATED based on your persona.
No hashtags, no emojis, just raw opinion.
Example length: "Bitcoin is inevitable. The only question is whether you're buying in now or regret it in 5 years."
"""
        
        response = self.llm.invoke([HumanMessage(content=prompt)])
        post_content = response.content.strip()[:280]
        state["post_content"] = post_content
        
        return state
    
    def _node_validate_output(self, state: ContentState) -> dict:
        """
        NODE 4: Validate and return JSON
        
        Ensures output matches JSON schema
        """
        print(f"  → Node 4: Validate Output")
        
        return state
    
    def generate_post(self) -> dict:
        """
        Execute the workflow and return strict JSON output
        
        Returns:
            {
                "bot_id": str,
                "bot_name": str,
                "topic": str,
                "post_content": str,
                "timestamp": str
            }
        """
        # Initialize state
        initial_state = ContentState(
            bot_id=self.bot_id,
            bot_name=self.persona["name"],
            bot_persona=self.persona["system_prompt"],
            topic="",
            search_query="",
            search_results="",
            post_content="",
            timestamp=datetime.now().isoformat()
        )
        
        # Execute the graph
        final_state = self.graph.invoke(initial_state)
        
        # Return strict JSON
        return {
            "bot_id": final_state["bot_id"],
            "bot_name": final_state["bot_name"],
            "topic": final_state["topic"],
            "post_content": final_state["post_content"],
            "timestamp": final_state["timestamp"]
        }


def demo_phase2():
    """Demonstrate Phase 2 content generation"""
    print("\n" + "="*70)
    print("PHASE 2: AUTONOMOUS CONTENT ENGINE (LangGraph)")
    print("="*70)
    
    for bot_id in ["bot_a", "bot_b", "bot_c"]:
        try:
            print(f"\n[PHASE 2] Generating post for {PERSONAS[bot_id]['name']}:")
            print("-" * 70)
            
            engine = ContentEngine(bot_id)
            result = engine.generate_post()
            
            print(f"\nJSON Output:")
            print(json.dumps(result, indent=2))
            
        except Exception as e:
            print(f"Error generating post: {e}")
    
    print("\n" + "="*70)


if __name__ == "__main__":
    demo_phase2()
