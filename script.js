
// ==========================================
// OPSBRIDGE AI — LIVE FRONTEND APPLICATION
// ==========================================

const API_BASE_URL = "https://opsbridgeai.onrender.com";

// Sample data is shown only if the backend cannot be reached.
const demoIncidents = [
    {
        id: "EXC-0001", order: "ORD-1002", type: "DUPLICATE_DISPATCH",
        risk: "HIGH", status: "Demo data",
        summary: "Two dispatch records exist for the same order.",
        evidence: ["Ordered quantity: 50", "Available inventory: 50", "Total dispatched quantity: 100"],
        cause: "Possible duplicate dispatch transactions or repeated records.",
        actions: ["Verify dispatch transaction IDs.", "Check shipment documents and carrier records.", "Reconcile inventory and dispatch records."],
        runbook: "KB001"
    },
    {
        id: "EXC-0002", order: "ORD-1001", type: "QUANTITY_MISMATCH",
        risk: "HIGH", status: "Demo data",
        summary: "Dispatched quantity is lower than ordered quantity.",
        evidence: ["Ordered quantity: 100", "Available inventory: 100", "Total dispatched quantity: 80"],
        cause: "Possible partial dispatch or missing dispatch records.",
        actions: ["Check pending shipment records.", "Verify dispatch documents.", "Reconcile the order quantity."],
        runbook: "KB002"
    },
    {
        id: "EXC-0003", order: "ORD-1002", type: "OVER_DISPATCH",
        risk: "CRITICAL", status: "Demo data",
        summary: "Total dispatched quantity exceeds the ordered quantity.",
        evidence: ["Ordered quantity: 50", "Available inventory: 50", "Total dispatched quantity: 100"],
        cause: "Possible duplicate dispatch or missing quantity validation.",
        actions: ["Verify physical shipment quantities.", "Check dispatch transaction history.", "Obtain human approval before any correction."],
        runbook: "KB003"
    },
    {
        id: "EXC-0004", order: "ORD-1005", type: "QUANTITY_MISMATCH",
        risk: "HIGH", status: "Demo data",
        summary: "No dispatch quantity has been recorded for this order.",
        evidence: ["Ordered quantity: 60", "Available inventory: 60", "Total dispatched quantity: 0"],
        cause: "Possible pending dispatch or missing transaction.",
        actions: ["Check order fulfilment status.", "Verify dispatch system records.", "Confirm whether the order is awaiting shipment."],
        runbook: "KB002"
    },
    {
        id: "EXC-0005", order: "ORD-9999", type: "UNKNOWN_ORDER",
        risk: "CRITICAL", status: "Demo data",
        summary: "A dispatch record references an order that does not exist in the order registry.",
        evidence: ["Dispatch order ID: ORD-9999", "Dispatched quantity: 20", "Matching order record: Not found"],
        cause: "Possible incorrect order reference or data synchronization issue.",
        actions: ["Verify the source transaction.", "Check order registry synchronization.", "Do not associate the dispatch with another order without verification."],
        runbook: "KB004"
    }
];

let incidents = [...demoIncidents];
let usingLiveData = false;
let selectedIncidentId = null;

const runbooks = [
    { id: "KB001", title: "Duplicate Dispatch", description: "Investigate repeated dispatch transactions, transaction IDs and shipment records.", tag: "Dispatch integrity" },
    { id: "KB002", title: "Quantity Mismatch", description: "Compare ordered, available and dispatched quantities to identify missing or partial records.", tag: "Data validation" },
    { id: "KB003", title: "Over Dispatch", description: "Investigate dispatch quantities exceeding the approved order quantity.", tag: "Operational risk" },
    { id: "KB004", title: "Unknown Order", description: "Investigate dispatch references that cannot be matched to the order registry.", tag: "Data integrity" }
];

const pageNames = {
    overview: "Overview",
    incidents: "Incident Monitoring",
    investigation: "AI Investigation",
    knowledge: "Knowledge Base",
    history: "Incident History"
};

// ==========================================
// DATA NORMALIZATION HELPERS
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function toDisplayList(value) {
    if (value === null || value === undefined) return [];

    if (Array.isArray(value)) {
        return value.flatMap(item => toDisplayList(item));
    }

    if (typeof value === "object") {
        const result = [];

        if (Array.isArray(value.facts)) {
            result.push(...value.facts.map(String));
        }

        if (Array.isArray(value.hypotheses)) {
            result.push(
                ...value.hypotheses.map(item => `Hypothesis: ${item}`)
            );
        }

        if (result.length) return result;

        if (value.id || value.topic) {
            return [`${value.id || ""} ${value.topic || ""}`.trim()];
        }

        return [JSON.stringify(value)];
    }

    return [String(value)];
}

function normalizeRunbooks(referenced) {
    if (!Array.isArray(referenced) || referenced.length === 0) {
        return "See retrieved runbooks";
    }

    return referenced.map(book => {
        if (typeof book === "string") return book;

        if (book && typeof book === "object") {
            return `${book.id || ""} ${book.topic || book.title || ""}`.trim();
        }

        return String(book);
    }).filter(Boolean).join(", ");
}

function normalizeIncident(record) {
    const ai = record.ai_analysis || {};

    const risk = String(
        ai.risk_level || record.severity || "MEDIUM"
    ).toUpperCase();

    const referenced = ai.referenced_runbooks || [];
    const actions = ai.recommended_actions || record.recommended_actions || [];
    const evidence = ai.evidence_analysis || record.evidence || [];

    const possibleCauses = record.possible_causes || [];

    return {
        id: record.exception_id || record.id ||
            `INC-${record.incident_number || "UNKNOWN"}`,

        order: record.order_id || record.order || "Unknown order",

        type: record.exception_type || record.type || "UNCLASSIFIED",

        risk: ["CRITICAL", "HIGH", "MEDIUM", "LOW"].includes(risk)
            ? risk
            : "MEDIUM",

        status: ai.requires_human_approval
            ? "Human Review Required"
            : "AI Investigation Available",

        summary: ai.incident_summary ||
            record.explanation ||
            record.summary ||
            "No AI summary is available.",

        evidence: toDisplayList(evidence),

        cause: ai.likely_root_cause ||
            possibleCauses.join("; ") ||
            record.cause ||
            "No possible cause recorded.",

        actions: toDisplayList(actions),

        runbook: normalizeRunbooks(referenced) !== "See retrieved runbooks"
            ? normalizeRunbooks(referenced)
            : (record.runbook || "See retrieved runbooks"),

        aiAnalysis: ai
    };
}

// ==========================================
// BACKEND CONNECTION
// ==========================================

function setConnectionStatus(message, isOnline) {
    const element = document.getElementById("connectionStatus");

    if (element) {
        element.textContent = message;
        element.classList.toggle("online", Boolean(isOnline));
        element.classList.toggle("offline", !isOnline);
    }

    console.info(`[OpsBridge API] ${message}`);
}

async function loadRealIncidents() {
    try {
        const response = await fetch(`${API_BASE_URL}/incidents`, {
            method: "GET",
            headers: { "Accept": "application/json" }
        });

        if (!response.ok) {
            throw new Error(`GET /incidents returned HTTP ${response.status}`);
        }

        const payload = await response.json();

        if (!Array.isArray(payload.incidents)) {
            throw new Error(
                "The /incidents response did not contain an incidents array."
            );
        }

        incidents = payload.incidents.map(normalizeIncident);
        usingLiveData = true;

        setConnectionStatus(
            `Connected · ${incidents.length} live incidents`,
            true
        );

        refreshDashboard();

    } catch (error) {
        usingLiveData = false;
        incidents = [...demoIncidents];

        setConnectionStatus(
            "Backend unavailable · showing demo data",
            false
        );

        console.error("Could not load live incidents:", error);
        refreshDashboard();
    }
}

// ==========================================
// NAVIGATION
// ==========================================

function navigateTo(page) {
    if (!pageNames[page]) return;

    document.querySelectorAll(".page").forEach(section =>
        section.classList.remove("active")
    );

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle("active", button.dataset.page === page);
    });

    const target = document.getElementById(`page-${page}`);
    if (target) target.classList.add("active");

    const heading = document.getElementById("pageHeading");
    const breadcrumb = document.getElementById("pageBreadcrumb");

    if (heading) {
        heading.textContent = page === "overview"
            ? "Operations Overview"
            : pageNames[page];
    }

    if (breadcrumb) breadcrumb.textContent = pageNames[page];

    const sidebar = document.getElementById("sidebar");
    if (sidebar) sidebar.classList.remove("open");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () =>
        navigateTo(button.dataset.page)
    );
});

document.querySelectorAll("[data-navigate]").forEach(button => {
    button.addEventListener("click", () =>
        navigateTo(button.dataset.navigate)
    );
});

const mobileMenu = document.getElementById("mobileMenu");

if (mobileMenu) {
    mobileMenu.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.toggle("open");
    });
}

// ==========================================
// METRICS AND CHARTS
// ==========================================

function renderMetrics() {
    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    setText("totalIncidents", incidents.length);

    setText(
        "criticalIncidents",
        incidents.filter(i => i.risk === "CRITICAL").length
    );

    setText(
        "highIncidents",
        incidents.filter(i => i.risk === "HIGH").length
    );

    setText(
        "affectedOrders",
        new Set(incidents.map(i => i.order)).size
    );

    setText("navIncidentCount", incidents.length);
}

function renderRiskChart() {
    const counts = {
        CRITICAL: incidents.filter(i => i.risk === "CRITICAL").length,
        HIGH: incidents.filter(i => i.risk === "HIGH").length,
        MEDIUM: incidents.filter(i => i.risk === "MEDIUM").length,
        LOW: incidents.filter(i => i.risk === "LOW").length
    };

    const total = Math.max(incidents.length, 1);
    const chart = document.getElementById("riskChart");

    if (!chart) return;

    chart.innerHTML = Object.entries(counts).map(([risk, count]) => `
        <div class="bar-row">
            <span>${risk}</span>
            <div class="bar-track">
                <div class="bar-fill ${risk.toLowerCase()}-fill"
                     style="width:${(count / total) * 100}%"></div>
            </div>
            <strong>${count}</strong>
        </div>
    `).join("");
}

function renderCategories() {
    const counts = {};

    incidents.forEach(incident => {
        counts[incident.type] = (counts[incident.type] || 0) + 1;
    });

    const categoryList = document.getElementById("categoryList");
    if (!categoryList) return;

    categoryList.innerHTML = Object.entries(counts).map(([type, count]) => `
        <div class="category-row">
            <span>${escapeHTML(type.replaceAll("_", " "))}</span>
            <span class="category-count">${count}</span>
        </div>
    `).join("");
}

// ==========================================
// INCIDENT TABLES
// ==========================================

function riskBadge(risk) {
    const safeRisk = ["CRITICAL", "HIGH", "MEDIUM", "LOW"].includes(risk)
        ? risk
        : "MEDIUM";

    return `<span class="risk-pill risk-${safeRisk.toLowerCase()}">${safeRisk}</span>`;
}

function incidentRow(incident) {
    return `
        <tr>
            <td><span class="id-text">${escapeHTML(incident.id)}</span></td>
            <td><span class="order-text">${escapeHTML(incident.order)}</span></td>
            <td>${escapeHTML(incident.type.replaceAll("_", " "))}</td>
            <td>${riskBadge(incident.risk)}</td>
            <td><span class="status-pill">${escapeHTML(incident.status)}</span></td>
            <td>
                <button class="row-action" data-detail="${escapeHTML(incident.id)}">
                    View details →
                </button>
            </td>
        </tr>
    `;
}

function renderRecentIncidents() {
    const element = document.getElementById("recentIncidents");

    if (element) {
        element.innerHTML = incidents.slice(0, 5).map(incidentRow).join("");
    }
}

function renderIncidentTable() {
    const searchElement = document.getElementById("incidentSearch");
    const riskElement = document.getElementById("riskFilter");
    const typeElement = document.getElementById("typeFilter");
    const table = document.getElementById("incidentTable");

    if (!table) return;

    const search = (searchElement?.value || "").trim().toLowerCase();
    const risk = riskElement?.value || "ALL";
    const type = typeElement?.value || "ALL";

    const filtered = incidents.filter(incident => {
        const matchesSearch =
            incident.id.toLowerCase().includes(search) ||
            incident.order.toLowerCase().includes(search) ||
            incident.type.toLowerCase().includes(search);

        const matchesRisk = risk === "ALL" || incident.risk === risk;
        const matchesType = type === "ALL" || incident.type === type;

        return matchesSearch && matchesRisk && matchesType;
    });

    table.innerHTML = filtered.length
        ? filtered.map(incidentRow).join("")
        : `<tr><td colspan="6">No matching incidents found.</td></tr>`;

    const count = document.getElementById("incidentCount");

    if (count) {
        count.textContent =
            `Showing ${filtered.length} of ${incidents.length} incidents`;
    }
}

function renderHistory() {
    const table = document.getElementById("historyTable");

    if (table) {
        table.innerHTML = incidents.map(incidentRow).join("");
    }
}

document.getElementById("incidentSearch")
    ?.addEventListener("input", renderIncidentTable);

document.getElementById("riskFilter")
    ?.addEventListener("change", renderIncidentTable);

document.getElementById("typeFilter")
    ?.addEventListener("change", renderIncidentTable);

// ==========================================
// INCIDENT DETAILS
// ==========================================

function openIncident(id) {
    const incident = incidents.find(item => item.id === id);
    if (!incident) return;

    selectedIncidentId = id;

    const title = document.getElementById("modalTitle");
    const content = document.getElementById("modalContent");

    if (title) {
        title.textContent = `${incident.id} — ${incident.order}`;
    }

    if (content) {
        content.innerHTML = `
            <div class="detail-section">
                <h4>Incident classification</h4>
                <p>${escapeHTML(incident.type.replaceAll("_", " "))} · ${escapeHTML(incident.risk)}</p>
                <p>${escapeHTML(incident.summary)}</p>
            </div>

            <div class="detail-section">
                <h4>Available evidence</h4>
                <ul>
                    ${incident.evidence.map(item =>
                        `<li>${escapeHTML(item)}</li>`
                    ).join("")}
                </ul>
            </div>

            <div class="detail-section">
                <h4>Possible cause (not verified)</h4>
                <p>${escapeHTML(incident.cause)}</p>
            </div>

            <div class="detail-section">
                <h4>Recommended investigation steps</h4>
                <ul>
                    ${incident.actions.map(item =>
                        `<li>${escapeHTML(item)}</li>`
                    ).join("")}
                </ul>
            </div>

            <div class="detail-section">
                <h4>Related knowledge article</h4>
                <p>${escapeHTML(incident.runbook)}</p>
            </div>

            <div class="detail-section">
                <h4>Human approval</h4>
                <p>
                    ${incident.aiAnalysis?.requires_human_approval
                        ? "Required before corrective action."
                        : "No approval flag was returned by the AI report."}
                </p>
            </div>
        `;
    }

    document.getElementById("incidentModal")?.classList.add("open");
}

document.addEventListener("click", event => {
    const button = event.target.closest("[data-detail]");

    if (button) {
        openIncident(button.dataset.detail);
    }
});

function closeModal() {
    document.getElementById("incidentModal")?.classList.remove("open");
}

document.getElementById("closeModal")
    ?.addEventListener("click", closeModal);

document.getElementById("modalCloseButton")
    ?.addEventListener("click", closeModal);

document.getElementById("incidentModal")
    ?.addEventListener("click", event => {
        if (event.target.id === "incidentModal") closeModal();
    });

document.getElementById("investigateFromModal")
    ?.addEventListener("click", () => {
        const incident = incidents.find(item => item.id === selectedIncidentId);

        closeModal();
        navigateTo("investigation");

        if (incident) {
            const input = document.getElementById("chatInput");

            if (input) {
                input.value = `Investigate ${incident.order}`;
                input.focus();
            }
        }
    });

// ==========================================
// KNOWLEDGE BASE
// ==========================================

function renderKnowledge() {
    const grid = document.getElementById("knowledgeGrid");
    if (!grid) return;

    grid.innerHTML = runbooks.map(book => `
        <div class="knowledge-card">
            <span class="kb-id">${escapeHTML(book.id)}</span>
            <h3>${escapeHTML(book.title)}</h3>
            <p>${escapeHTML(book.description)}</p>
            <span class="kb-tag">${escapeHTML(book.tag)}</span>
        </div>
    `).join("");
}

// ==========================================
// LIVE AI ASSISTANT
// Requires POST /chat on the FastAPI backend.
// ==========================================

function addChatMessage(text, sender) {
    const chatArea = document.getElementById("chatArea");
    if (!chatArea) return;

    const message = document.createElement("div");
    message.className = `chat-message ${sender}-message`;

    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.textContent = sender === "user" ? "You" : "✳";

    const content = document.createElement("div");
    content.className = "message-content";

    const heading = document.createElement("strong");
    heading.textContent = sender === "user" ? "You" : "OpsBridge Assistant";

    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    content.append(heading, paragraph);
    message.append(avatar, content);

    chatArea.appendChild(message);
    chatArea.scrollTop = chatArea.scrollHeight;
}

async function askLiveAssistant(question) {
    const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({ question })
    });

    if (!response.ok) {
        const body = await response.text();

        throw new Error(
            `POST /chat returned HTTP ${response.status}. ${body.slice(0, 250)}`
        );
    }

    const data = await response.json();

    return data.answer ||
        data.response ||
        data.result ||
        "The AI backend returned an empty response.";
}

const chatForm = document.getElementById("chatForm");

if (chatForm) {
    chatForm.addEventListener("submit", async event => {
        event.preventDefault();

        const input = document.getElementById("chatInput");
        const question = input?.value.trim();

        if (!question) return;

        addChatMessage(question, "user");
        input.value = "";

        const submitButton = chatForm.querySelector('button[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
        }

        let statusParagraph = null;

        try {
            addChatMessage(
                "Investigating with the live OpsBridge AI agent…",
                "assistant"
            );

            const messages = document.querySelectorAll(
                "#chatArea .assistant-message"
            );

            const lastMessage = messages[messages.length - 1];

            statusParagraph = lastMessage?.querySelector(
                ".message-content p"
            );

            const answer = await askLiveAssistant(question);

            if (statusParagraph) {
                statusParagraph.textContent = answer;
            } else {
                addChatMessage(answer, "assistant");
            }

        } catch (error) {
            console.error("Live AI chat failed:", error);

            if (statusParagraph) {
                statusParagraph.textContent =
                    `Live AI request failed. ${error.message}`;
            } else {
                addChatMessage(
                    `Live AI request failed. ${error.message}`,
                    "assistant"
                );
            }

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}

document.querySelectorAll("[data-question]").forEach(button => {
    button.addEventListener("click", () => {
        const input = document.getElementById("chatInput");

        if (!input) return;

        input.value = button.dataset.question;

        document.getElementById("chatForm")?.requestSubmit();
    });
});

// ==========================================
// REFRESH AND INITIALIZE
// ==========================================

function refreshDashboard() {
    renderMetrics();
    renderRiskChart();
    renderCategories();
    renderRecentIncidents();
    renderIncidentTable();
    renderHistory();
    renderKnowledge();
}

function initializeDashboard() {
    refreshDashboard();
    loadRealIncidents();
}

initializeDashboard();
