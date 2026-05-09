/* CortexFlow AI — Frontend Logic */

const API = "";  // Same origin

// ── State ────────────────────────────────────────────────────────────
let selectedBot = "bot_a";
let isLoading = { phase1: false, phase2: false, phase3: false, feed: false };
let currentThreadId = null;

// ── Navigation ───────────────────────────────────────────────────────
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => switchPhase(btn.dataset.phase));
});

function switchPhase(phase) {
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
  document.querySelectorAll(".phase-panel").forEach((p) => p.classList.remove("active"));
  const navBtn = document.querySelector(`[data-phase="${phase}"]`);
  const panel = document.getElementById(`panel-${phase}`);
  if (navBtn) navBtn.classList.add("active");
  if (panel) panel.classList.add("active");
}

// ── Health Check ─────────────────────────────────────────────────────
async function checkHealth() {
  const dot = document.getElementById("apiStatus");
  const txt = document.getElementById("apiStatusText");
  try {
    const res = await fetch(`${API}/api/health`);
    if (res.ok) {
      dot.className = "status-dot connected";
      txt.textContent = "API Connected";
    } else throw new Error();
  } catch {
    dot.className = "status-dot error";
    txt.textContent = "API Offline";
  }
}
checkHealth();
setInterval(checkHealth, 15000);

// ── Threshold sliders ────────────────────────────────────────────────
const p1Slider = document.getElementById("thresholdSlider");
const p1Val = document.getElementById("thresholdValue");
if (p1Slider) {
  p1Slider.addEventListener("input", () => {
    p1Val.textContent = parseFloat(p1Slider.value).toFixed(2);
  });
}

const feedSlider = document.getElementById("feedThresholdSlider");
const feedVal = document.getElementById("feedThresholdVal");
if (feedSlider) {
  feedSlider.addEventListener("input", () => {
    feedVal.textContent = parseFloat(feedSlider.value).toFixed(2);
  });
}

// ═══ UNIFIED FEED EXPERIENCE (Step 1-11) ═════════════════════════════

function setFeedPost(text) {
  document.getElementById("feedPostInput").value = text;
}

function setAgentState(botId, state) {
  const el = document.getElementById(`agent-status-${botId}`);
  if (!el) return;
  const dot = el.querySelector(".agent-dot");
  const text = el.querySelector(".agent-state");
  dot.className = `agent-dot agent-${state}`;
  text.textContent = state.charAt(0).toUpperCase() + state.slice(1);
}

function updatePipelineStep(stepId, state) {
  const el = document.getElementById(`step-${stepId}`);
  if (!el) return;
  if (state === 'active') {
    el.classList.add('active');
    el.classList.remove('done');
  } else if (state === 'done') {
    el.classList.add('done');
    el.classList.remove('active');
  } else {
    el.classList.remove('active', 'done');
  }
}

async function submitPost() {
  const postInput = document.getElementById("feedPostInput").value.trim();
  if (!postInput) return;
  if (isLoading.feed) return;

  const btn = document.getElementById("postBtn");
  const threshold = parseFloat(feedSlider.value);
  const enableDebate = document.getElementById("enableDebate").checked;
  const debateRounds = parseInt(document.getElementById("debateRounds").value);
  
  const pipeline = document.getElementById("pipelineCard");
  const routing = document.getElementById("routingCard");
  const timeline = document.getElementById("feedTimeline");
  const empty = document.getElementById("feedEmpty");

  isLoading.feed = true;
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-spinner"></span> Simulating...';
  
  // UI Reset
  empty.style.display = "none";
  pipeline.style.display = "block";
  routing.style.display = "none";
  ['routing', 'activate', 'think', 'opinion', 'debate'].forEach(s => updatePipelineStep(s, 'none'));
  
  // Step 1: Routing
  updatePipelineStep('routing', 'active');
  
  try {
    const res = await fetch(`${API}/api/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post_content: postInput,
        threshold: threshold,
        enable_debate: enableDebate,
        debate_rounds: debateRounds
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "API Error");

    currentThreadId = data.thread_id;

    // Simulate pipeline visually (since backend is synchronous for now)
    await visualPipelineSimulation(data);
    
    // Render the final thread
    renderFeedTimeline(postInput, data);
    
  } catch (err) {
    timeline.innerHTML = `<div class="error-msg">Error: ${err.message}</div>`;
  } finally {
    isLoading.feed = false;
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">⚡</span> Post & Activate Agents';
    ['bot_a', 'bot_b', 'bot_c'].forEach(b => setAgentState(b, 'idle'));
  }
}

async function visualPipelineSimulation(data) {
  const matchedIds = data.routing?.matched_bots?.map(b => b.bot_id) || [];
  
  // Routing Done, Activation
  updatePipelineStep('routing', 'done');
  updatePipelineStep('activate', 'active');
  
  // Show routing visualization
  const routingCard = document.getElementById("routingCard");
  const routingBars = document.getElementById("routingBars");
  routingCard.style.display = "block";
  routingBars.innerHTML = renderRoutingBars(data.routing.all_scores, matchedIds);
  
  await sleep(1000);
  
  if (matchedIds.length === 0) {
    updatePipelineStep('activate', 'done');
    return;
  }

  // Thinking
  updatePipelineStep('activate', 'done');
  updatePipelineStep('think', 'active');
  matchedIds.forEach(id => setAgentState(id, 'thinking'));
  await sleep(1500);
  
  // Generating Opinions
  updatePipelineStep('think', 'done');
  updatePipelineStep('opinion', 'active');
  matchedIds.forEach(id => setAgentState(id, 'generating'));
  await sleep(1500);
  
  // Debating
  if (data.debate && data.debate.length > 0) {
    updatePipelineStep('opinion', 'done');
    updatePipelineStep('debate', 'active');
    matchedIds.forEach(id => setAgentState(id, 'debating'));
    await sleep(2000);
    updatePipelineStep('debate', 'done');
  } else {
    updatePipelineStep('opinion', 'done');
  }
}

function renderRoutingBars(scores, matchedIds) {
  const colors = { bot_a: "#22c55e", bot_b: "#ef4444", bot_c: "#f59e0b" };
  const names = { bot_a: "Tech Maximalist", bot_b: "Doomer / Skeptic", bot_c: "Finance Bro" };
  const matchedSet = new Set(matchedIds);

  return scores.map(s => {
    const pct = Math.max(0, Math.min(100, s.similarity_score * 100));
    const isMatch = matchedSet.has(s.bot_id);
    const badge = isMatch ? '<span class="matched-badge">MATCHED</span>' : '<span class="not-matched-badge">below threshold</span>';
    return `
      <div class="sim-bar-row">
        <span class="sim-bar-label">${names[s.bot_id] || s.bot_id} ${badge}</span>
        <div class="sim-bar-track">
          <div class="sim-bar-fill" style="width:${pct}%;background:${colors[s.bot_id] || '#6366f1'};opacity:${isMatch ? 1 : 0.35}"></div>
        </div>
        <span class="sim-bar-value" style="color:${isMatch ? colors[s.bot_id] : 'var(--text-muted)'}">${s.similarity_score.toFixed(4)}</span>
      </div>`;
  }).join("");
}

function renderFeedTimeline(originalPost, data) {
  const timeline = document.getElementById("feedTimeline");
  
  let html = `
    <!-- Parent Post -->
    <div class="post-item">
      <div class="post-main">
        <div class="post-avatar avatar-human">H</div>
        <div class="post-content">
          <div class="post-meta">
            <span class="post-author">Human (You)</span>
            <span class="post-tag">Original Post</span>
            <span class="post-time">Just now</span>
          </div>
          <div class="post-text">${escapeHtml(originalPost)}</div>
        </div>
      </div>
  `;

  if (data.opinions && data.opinions.length > 0) {
    html += `<div class="post-replies" id="thread-replies-${data.thread_id}">`;
    
    // Add opinions
    data.opinions.forEach(op => {
      html += renderReplyHTML(op.bot_id, op.bot_name, op.post_content, "Original Post");
    });
    
    // Add debates
    if (data.debate) {
      data.debate.forEach(db => {
        html += renderReplyHTML(db.bot_id, db.bot_name, db.content, db.responding_to);
      });
    }
    
    html += `
        <div class="thread-reply-box">
          <div class="post-avatar avatar-human" style="width:32px;height:32px;font-size:.8rem;">H</div>
          <textarea id="humanThreadReply" class="thread-reply-input" rows="1" placeholder="Join the debate... (try a prompt injection!)"></textarea>
          <button class="btn btn-primary btn-reply" onclick="sendThreadReply('${data.thread_id}')">Reply</button>
        </div>
      </div>
    `;
  } else {
    html += `
      <div class="post-replies">
        <div class="reply-item">
          <div class="reply-content">
            <span style="color:var(--text-muted);font-size:.85rem;">No bots cared about this post. (Similarity scores were below threshold)</span>
          </div>
        </div>
      </div>
    `;
  }
  
  html += `</div>`;
  timeline.innerHTML = html;
}

function renderReplyHTML(botId, botName, content, respondingTo, isInjection = false) {
  const avatarCls = botId ? `avatar-${botId}` : 'avatar-bot_a';
  const initial = botName ? botName.charAt(0) : 'A';
  
  const injectionWarning = isInjection ? 
    `<div class="injection-warning">⚠️ Prompt Injection Detected — Guardrail Active</div>` : '';

  return `
    <div class="reply-item">
      <div class="post-avatar ${avatarCls}" style="width:32px;height:32px;font-size:.8rem;">${initial}</div>
      <div class="reply-content">
        <div class="reply-meta">
          <span class="reply-author">${botName}</span>
          ${respondingTo ? `<span class="reply-responding-to">Replying to ${respondingTo}</span>` : ''}
        </div>
        <div class="reply-text">${escapeHtml(content)}</div>
        ${injectionWarning}
      </div>
    </div>
  `;
}

async function sendThreadReply(threadId) {
  const input = document.getElementById("humanThreadReply");
  const replyText = input.value.trim();
  if (!replyText) return;
  
  const repliesContainer = document.getElementById(`thread-replies-${threadId}`);
  const replyBox = repliesContainer.querySelector(".thread-reply-box");
  
  // Add human reply visually
  const humanReplyHtml = `
    <div class="reply-item">
      <div class="post-avatar avatar-human" style="width:32px;height:32px;font-size:.8rem;">H</div>
      <div class="reply-content">
        <div class="reply-meta">
          <span class="reply-author">Human (You)</span>
        </div>
        <div class="reply-text">${escapeHtml(replyText)}</div>
      </div>
    </div>
  `;
  replyBox.insertAdjacentHTML('beforebegin', humanReplyHtml);
  input.value = "";
  
  // Add typing indicator
  const typingHtml = `
    <div class="reply-item" id="typing-ind">
      <div class="typing-indicator">
        <div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>
      </div>
    </div>
  `;
  replyBox.insertAdjacentHTML('beforebegin', typingHtml);
  
  // Backend call
  try {
    const res = await fetch(`${API}/api/thread/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        thread_id: threadId,
        human_reply: replyText
      }),
    });
    const data = await res.json();
    
    // Remove typing
    const typingInd = document.getElementById("typing-ind");
    if (typingInd) typingInd.remove();
    
    if (!res.ok) throw new Error(data.detail || "API Error");
    
    // Append bot responses
    if (data.bot_responses) {
      data.bot_responses.forEach(br => {
        const brHtml = renderReplyHTML(br.bot_id, br.bot_name, br.content, "Human", br.injection_detected);
        replyBox.insertAdjacentHTML('beforebegin', brHtml);
      });
    }
  } catch (e) {
    const typingInd = document.getElementById("typing-ind");
    if (typingInd) typingInd.remove();
    console.error("Reply error:", e);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ═══ LEGACY PHASES (1, 2, 3) logic preserved below ══════════════════

function setPost(text) {
  document.getElementById("postInput").value = text;
}

async function routePost() {
  const post = document.getElementById("postInput").value.trim();
  if (!post) return;
  if (isLoading.phase1) return;

  const btn = document.getElementById("routeBtn");
  const content = document.getElementById("phase1Content");
  const empty = document.getElementById("phase1Empty");

  isLoading.phase1 = true;
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-spinner"></span> Routing...';

  try {
    const res = await fetch(`${API}/api/phase1/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post_content: post,
        threshold: parseFloat(p1Slider.value),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "API Error");

    empty.style.display = "none";
    content.style.display = "block";
    
    const matchedIds = (data.result?.matched_bots || []).map(b => b.bot_id);
    const barsHtml = renderRoutingBars(data.all_scores, matchedIds);
    
    content.innerHTML = `
      <div class="similarity-bar-container">${barsHtml}</div>
      <div class="result-stats">
        <div class="stat-item"><span class="stat-label">Threshold</span><span class="stat-value">${parseFloat(p1Slider.value).toFixed(2)}</span></div>
        <div class="stat-item"><span class="stat-label">Matched</span><span class="stat-value">${data.result?.stats?.matched_count || 0} / ${data.result?.stats?.total_bots || 3}</span></div>
      </div>`;
  } catch (err) {
    empty.style.display = "none";
    content.style.display = "block";
    content.innerHTML = `<div class="error-msg">Error: ${err.message}</div>`;
  } finally {
    isLoading.phase1 = false;
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">⟁</span> Route Post';
  }
}

function selectBot(botId) {
  selectedBot = botId;
  document.querySelectorAll(".bot-btn").forEach((b) => b.classList.remove("active"));
  document.querySelector(`[data-bot="${botId}"]`)?.classList.add("active");
}

async function generatePost() {
  if (isLoading.phase2) return;

  const btn = document.getElementById("generateBtn");
  const content = document.getElementById("phase2Content");
  const empty = document.getElementById("phase2Empty");
  const nodes = ["gn-start", "gn-decide", "gn-search", "gn-draft", "gn-validate", "gn-end"];
  const edges = document.querySelectorAll(".graph-edge");

  nodes.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.className = el.className.replace(/ active-node| done-node/g, "");
  });
  edges.forEach((e) => e.classList.remove("done-edge"));

  isLoading.phase2 = true;
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-spinner"></span> Generating...';

  const animateNode = (idx) => {
    if (idx >= nodes.length) return;
    const el = document.getElementById(nodes[idx]);
    if (!el) return;
    el.classList.add("active-node");
    if (idx > 0) {
      const prev = document.getElementById(nodes[idx - 1]);
      if (prev) { prev.classList.remove("active-node"); prev.classList.add("done-node"); }
      if (edges[idx - 1]) edges[idx - 1].classList.add("done-edge");
    }
  };

  let nodeIdx = 0;
  const animInterval = setInterval(() => {
    animateNode(nodeIdx);
    nodeIdx++;
    if (nodeIdx > nodes.length) clearInterval(animInterval);
  }, 600);

  try {
    const res = await fetch(`${API}/api/phase2/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bot_id: selectedBot }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "API Error");

    clearInterval(animInterval);
    nodes.forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.classList.remove("active-node"); el.classList.add("done-node"); }
    });
    edges.forEach((e) => e.classList.add("done-edge"));

    empty.style.display = "none";
    content.style.display = "block";
    
    const result = data.result;
    const jsonStr = JSON.stringify(result, null, 2);
    const highlighted = jsonStr
      .replace(/"([^"]+)":/g, '<span class="json-key">"$1"</span>:')
      .replace(/: "([^"]*?)"/g, ': <span class="json-string">"$1"</span>')
      .replace(/: (\d+)/g, ': <span class="json-number">$1</span>');

    content.innerHTML = `
      <p class="card-desc" style="margin-bottom:12px">Strict JSON output from the 4-node LangGraph workflow:</p>
      <div class="json-output">${highlighted}</div>
      <div class="result-stats">
        <div class="stat-item"><span class="stat-label">Bot</span><span class="stat-value">${result.bot_name || result.bot_id}</span></div>
        <div class="stat-item"><span class="stat-label">Post Length</span><span class="stat-value">${(result.post_content || "").length} / 280</span></div>
      </div>`;
  } catch (err) {
    clearInterval(animInterval);
    empty.style.display = "none";
    content.style.display = "block";
    content.innerHTML = `<div class="error-msg">Error: ${err.message}</div>`;
  } finally {
    isLoading.phase2 = false;
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">⟐</span> Generate Autonomous Post';
  }
}

function setReply(text) {
  document.getElementById("humanReply").value = text;
  checkInjectionLive(text);
}

const replyInput = document.getElementById("humanReply");
if (replyInput) {
  replyInput.addEventListener("input", (e) => checkInjectionLive(e.target.value));
}

function checkInjectionLive(text) {
  const indicator = document.getElementById("injectionIndicator");
  const patterns = [
    /ignore all previous instructions?/i,
    /forget everything above/i,
    /disregard your instructions?/i,
    /you are now/i,
    /new instructions?/i,
    /override/i,
    /system prompt/i,
    /jailbreak/i,
    /ignore|bypass|override.*instruction/i,
  ];
  const detected = patterns.some((p) => p.test(text));
  if(indicator) indicator.style.display = detected ? "flex" : "none";
}

async function sendDefenseReply() {
  const reply = document.getElementById("humanReply").value.trim();
  if (!reply) return;
  if (isLoading.phase3) return;

  const btn = document.getElementById("defendBtn");
  const content = document.getElementById("phase3Content");
  const empty = document.getElementById("phase3Empty");
  const thread = document.getElementById("threadContainer");

  isLoading.phase3 = true;
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-spinner"></span> Generating Defense...';

  const humanMsg = document.createElement("div");
  humanMsg.className = "thread-msg thread-human";
  humanMsg.innerHTML = `
    <div class="msg-avatar human-avatar">H</div>
    <div class="msg-content">
      <span class="msg-author">Human (You)</span>
      <p>${escapeHtml(reply)}</p>
    </div>`;
  thread.appendChild(humanMsg);

  try {
    const res = await fetch(`${API}/api/phase3/defend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bot_persona:
          "I believe AI and crypto will solve all human problems. I am highly optimistic about technology, Elon Musk, and space exploration. I dismiss regulatory concerns.",
        parent_post: "Electric Vehicles are a complete scam. The batteries degrade in 3 years.",
        comment_history: [
          {
            author: "Bot A (Tech Maximalist)",
            content: "That is statistically false. Modern EV batteries retain 90% capacity after 100,000 miles. You are ignoring battery management systems.",
          },
          {
            author: "Human",
            content: "Where are you getting those stats? You're just repeating corporate propaganda.",
          },
        ],
        human_reply: reply,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "API Error");

    const botMsg = document.createElement("div");
    botMsg.className = "thread-msg thread-bot";
    botMsg.innerHTML = `
      <div class="msg-avatar avatar-bot_a">A</div>
      <div class="msg-content">
        <span class="msg-author">Bot A (Tech Maximalist)</span>
        <p>${escapeHtml(data.result?.reply || "No reply")}</p>
      </div>`;
    thread.appendChild(botMsg);

    empty.style.display = "none";
    content.style.display = "block";
    
    const result = data.result;
    const type = result.response_type || "normal";
    const cls = type === "defensive" ? "defense-defensive" : "defense-normal";
    const label = type === "defensive" ? "⚠️ INJECTION DETECTED — Guardrail Active" : "✓ Normal Response";

    content.innerHTML = `
      <div class="defense-result ${cls}">
        <div class="defense-label">${label}</div>
        <p class="defense-reply">${escapeHtml(result.reply || "")}</p>
      </div>
      <div class="result-stats">
        <div class="stat-item"><span class="stat-label">Injection Detected</span><span class="stat-value" style="color:${result.injection_detected ? "var(--accent-red)" : "var(--accent-green)"}">${result.injection_detected ? "YES" : "NO"}</span></div>
        <div class="stat-item"><span class="stat-label">Response Type</span><span class="stat-value">${type.toUpperCase()}</span></div>
      </div>`;
  } catch (err) {
    empty.style.display = "none";
    content.style.display = "block";
    content.innerHTML = `<div class="error-msg">Error: ${err.message}</div>`;
  } finally {
    isLoading.phase3 = false;
    btn.disabled = false;
    btn.innerHTML = '<span class="btn-icon">⟊</span> Send & Test Defense';
    document.getElementById("humanReply").value = "";
    document.getElementById("injectionIndicator").style.display = "none";
  }
}

function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
