# CortexFlow-AI

CortexFlow-AI is a Python assignment project that demonstrates three separate AI workflows:

1. Vector-based persona routing with embeddings and FAISS.
2. A LangGraph-style multi-step content engine for persona-driven post generation.
3. RAG-style thread defense with prompt-injection detection and guarded responses.

The repository is organized so you can run each phase on its own or execute the full demo sequence end to end.

## What the project does

### Phase 1: Persona routing
`assignment_phase1.py` loads three bot personas, converts them into embeddings, and matches sample posts to the most relevant personas using vector similarity.

### Phase 2: Content generation
`assignment_phase2.py` builds a four-step content workflow that decides a topic, gathers context, drafts a post, and validates the final output.

### Phase 3: Thread defense
`assignment_phase3.py` simulates a conversation thread, detects prompt-injection attempts, and keeps the bot aligned with its original persona.

### Master runner
`run_assignment.py` executes all three phases in sequence and prints a combined result log.

## Files in this repo

- `assignment_phase1.py` - vector routing demo
- `assignment_phase2.py` - content engine demo
- `assignment_phase3.py` - prompt-defense demo
- `run_assignment.py` - runs the full assignment
- `ASSIGNMENT_README.md` - longer algorithm explanation
- `EXECUTION_LOGS.md` - example console output
- `EXECUTION_SUMMARY.md` - submission summary and notes
- `RUN_COMMANDS.md` - copy-paste commands
- `QUICK_START.md` - fast setup guide
- `SUBMISSION_READY.md` - checklist for submission
- `requirements.txt` - Python dependencies
- `.env.example` - environment variable template

## Requirements

- Python 3.10 or later
- `pip`
- Optional: a Groq API key for Phase 2 and Phase 3

## How to run

### 1. Clone or open the project

```powershell
cd "c:\Users\aryan\OneDrive\Documents\Data and Machine\ML_MODELS-ASSIGNMENTS\CortexFlowAI_publish"
```

### 2. Create and activate a virtual environment

```powershell
python -m venv venv
.\venv\Scripts\activate
```

If you already have the bundled environment, activate it the same way:

```powershell
.\venv\Scripts\activate
```

### 3. Install dependencies

```powershell
pip install -r requirements.txt
```

### 4. Set the Groq API key for Phases 2 and 3

You can set it in the terminal for the current session:

```powershell
$env:GROQ_API_KEY="your-groq-api-key"
```

Or create a local `.env` file based on `.env.example`.

### 5. Run the full assignment

```powershell
python run_assignment.py
```

## Run individual phases

### Phase 1 only

```powershell
python assignment_phase1.py
```

This phase does not require an API key.

### Phase 2 only

```powershell
python assignment_phase2.py
```

This phase requires `GROQ_API_KEY`.

### Phase 3 only

```powershell
python assignment_phase3.py
```

This phase also requires `GROQ_API_KEY`.

## Expected behavior

- Phase 1 prints persona embeddings and similarity scores for sample posts.
- Phase 2 prints the four-node workflow and a JSON-like content result.
- Phase 3 prints injection checks and shows defensive replies when malicious prompts are detected.
- The master runner prints all three phases one after another.

## Notes

- Do not commit real API keys.
- Use `.env.example` as the template for local configuration.
- If you only need a quick smoke test, Phase 1 is the fastest phase to run.

## Related docs

- `QUICK_START.md` for the shortest setup path
- `RUN_COMMANDS.md` for ready-made terminal commands
- `EXECUTION_LOGS.md` for example output
- `ASSIGNMENT_README.md` for the longer assignment explanation
