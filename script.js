// ==========================================
// OPSBRIDGE AI — LIVE FRONTEND APPLICATION
// Version 1.3.1 — DOM-safe initialization
// ==========================================

(() => {
    const startOpsBridge = () => {

const API_BASE_URL = "https://opsbridgeai.onrender.com";

// ==========================================
// DEMONSTRATION INCIDENTS
// ==========================================

const demoIncidents = [
    {
        id: "EXC-0001",
        order: "ORD-1002",
        type: "DUPLICATE_DISPATCH",
        risk: "HIGH",
        status: "Demo data",
        summary: "Two dispatch records exist for the same order.",
        evidence: [
            "Ordered quantity: 50",
            "Available inventory: 50",
            "Total dispatched quantity: 100"
        ],
        cause: "Possible duplicate dispatch transactions or repeated records.",
        actions: [
            "Verify dispatch transaction IDs.",
            "Check shipment documents and carrier records.",
            "Reconcile inventory and dispatch records."
        ],
        runbook: "KB001"
    },
    {
        id: "EXC-0002",
        order: "ORD-1001",
        type: "QUANTITY_MISMATCH",
        risk: "HIGH",
        status: "Demo data",
        summary: "Dispatched quantity is lower than ordered quantity.",
        evidence: [
            "Ordered quantity: 100",
            "Available inventory: 100",
            "Total dispatched quantity: 80"
        ],
        cause: "Possible partial dispatch or missing dispatch records.",
        actions: [
            "Check pending shipment records.",
            "Verify dispatch documents.",
            "Reconcile the order quantity."
        ],
        runbook: "KB002"
    },
    {
        id: "EXC-0003",
        order: "ORD-1002",
        type: "OVER_DISPATCH",
        risk: "CRITICAL",
        status: "Demo data",
        summary: "Total dispatched quantity exceeds the ordered quantity.",
        evidence: [
            "Ordered quantity: 50",
            "Available inventory: 50",
            "Total dispatched quantity: 100"
        ],
        cause: "Possible duplicate dispatch or missing quantity validation.",
        actions: [
            "Verify physical shipment quantities.",
            "Check dispatch transaction history.",
            "Obtain human approval before any correction."
        ],
        runbook: "KB003"
    },
    {
        id: "EXC-0004",
        order: "ORD-1005",
        type: "QUANTITY_MISMATCH",
        risk: "HIGH",
        status: "Demo data",
        summary: "No dispatch quantity has been recorded for this order.",
        evidence: [
            "Ordered quantity: 60",
            "Available inventory: 60",
            "Total dispatched quantity: 0"
        ],
        cause: "Possible pending dispatch or missing transaction.",
        actions: [
            "Check order fulfilment status.",
            "Verify dispatch system records.",
            "Confirm whether the order is awaiting shipment."
        ],
        runbook: "KB002"
    },
    {
        id: "EXC-0005",
        order: "ORD-9999",
        type: "UNKNOWN_ORDER",
        risk: "CRITICAL",
        status: "Demo data",
        summary: "A dispatch record references an order that does not exist in the order registry.",
        evidence: [
            "Dispatch order ID: ORD-9999",
            "Dispatched quantity: 20",
            "Matching order record: Not found"
        ],
        cause: "Possible incorrect order reference or data synchronization issue.",
        actions: [
            "Verify the source transaction.",
            "Check order registry synchronization.",
            "Do not associate the dispatch with another order without verification."
        ],
        runbook: "KB004"
    }
];

let incidents = [...demoIncidents];
let usingLiveData = false;
let selectedIncidentId = null;

let liveOrders = [];
let liveWarehouses = [];
let liveStock = [];

const uploadedDatasets = new Set();

const runbooks = [
    {
        id: "KB001",
        title: "Duplicate Dispatch",
        description: "Investigate repeated dispatch transactions, transaction IDs and shipment records.",
        tag: "Dispatch integrity"
    },
    {
        id: "KB002",
        title: "Quantity Mismatch",
        description: "Compare ordered, available and dispatched quantities to identify missing or partial records.",
        tag: "Data validation"
    },
    {
        id: "KB003",
        title: "Over Dispatch",
        description: "Investigate dispatch quantities exceeding the approved order quantity.",
        tag: "Operational risk"
    },
    {
        id: "KB004",
        title: "Unknown Order",
        description: "Investigate dispatch references that cannot be matched to the order registry.",
        tag: "Data integrity"
    }
];

const pageNames = {
    overview: "Overview",
    data: "Data Management",
    orders: "Orders Management",
    inventory: "Inventory & Warehouses",
    routing: "Smart Warehouse Routing",
    incidents: "Incident Monitoring",
    investigation: "AI Investigation",
    knowledge: "Knowledge Base",
    history: "Incident History"
};

// ==========================================
// GENERAL HELPERS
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

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
}

function setHTML(id, value) {
    const element = document.getElementById(id);
    if (element) element.innerHTML = value;
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString();
}

function displayValue(value, fallback = "—") {
    if (value === null || value === undefined || value === "") {
        return fallback;
    }

    return String(value);
}

function getFirstArray(payload, keys = []) {
    if (Array.isArray(payload)) return payload;

    if (!payload || typeof payload !== "object") return [];

    for (const key of keys) {
        if (Array.isArray(payload[key])) {
            return payload[key];
        }
    }

    if (payload.data && typeof payload.data === "object") {
        for (const key of keys) {
            if (Array.isArray(payload.data[key])) {
                return payload.data[key];
            }
        }
    }

    return [];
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

// ==========================================
// API REQUEST HELPER
// ==========================================

async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers: {
            "Accept": "application/json",
            ...(options.body instanceof FormData
                ? {}
                : { "Content-Type": "application/json" }),
            ...(options.headers || {})
        }
    });

    const raw = await response.text();

    let payload = {};

    if (raw) {
        try {
            payload = JSON.parse(raw);
        } catch {
            payload = { detail: raw };
        }
    }

    if (!response.ok) {
        const detail = typeof payload.detail === "string"
            ? payload.detail
            : JSON.stringify(payload.detail || payload);

        throw new Error(
            `HTTP ${response.status}: ${detail || "Request failed"}`
        );
    }

    return payload;
}
      // ==========================================
// INCIDENT NORMALIZATION
// ==========================================

function normalizeIncident(record) {
    const ai = record.ai_analysis || {};

    const risk = String(
        ai.risk_level || record.severity || "MEDIUM"
    ).toUpperCase();

    const referenced = ai.referenced_runbooks || [];
    const actions = ai.recommended_actions || record.recommended_actions || [];
    const evidence = ai.evidence_analysis || record.evidence || [];

    const possibleCauses = Array.isArray(record.possible_causes)
        ? record.possible_causes
        : [];

    const runbookReferences = normalizeRunbooks(referenced);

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

        runbook: runbookReferences !== "See retrieved runbooks"
            ? runbookReferences
            : (record.runbook || "See retrieved runbooks"),

        aiAnalysis: ai
    };
}

// ==========================================
// BACKEND CONNECTION
// ==========================================

function setConnectionStatus(message, isOnline) {
    const element = document.getElementById("connectionStatus");
    const dot = document.getElementById("connectionDot");
    const topStatus = document.getElementById("topConnectionStatus");
    const topDot = document.getElementById("topConnectionDot");
    const description = document.getElementById("connectionDescription");
    const aiStatus = document.getElementById("aiBackendStatus");
    const aiNotice = document.getElementById("aiNotice");

    if (element) {
        element.textContent = message;
        element.classList.toggle("online", Boolean(isOnline));
        element.classList.toggle("offline", !isOnline);
    }

    [dot, topDot].forEach(item => {
        if (item) {
            item.classList.toggle("online", Boolean(isOnline));
            item.classList.toggle("offline", !isOnline);
        }
    });

    if (topStatus) {
        topStatus.textContent = isOnline ? "CONNECTED" : "OFFLINE";
    }

    if (description) {
        description.textContent = isOnline
            ? "Connected to the OpsBridge AI API."
            : "Backend unavailable. Some screens may show cached or demonstration data.";
    }

    if (aiStatus) {
        aiStatus.textContent = isOnline
            ? "BACKEND CONNECTED"
            : "BACKEND OFFLINE";
    }

    if (aiNotice) {
        aiNotice.textContent = isOnline
            ? "The backend is reachable. AI chat requests are available."
            : "The backend is currently unavailable.";
    }

    const sourceNotice = document.getElementById("dataSourceNotice");

    if (sourceNotice) {
        sourceNotice.textContent = isOnline
            ? "Live operational data loaded from the OpsBridge AI backend."
            : "Backend unavailable. Displaying demonstration incident data.";
    }

    console.info(`[OpsBridge API] ${message}`);
}

async function loadRealIncidents() {
    try {
        const payload = await apiRequest("/incidents");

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
            "Backend unavailable · showing demo incidents",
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

    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
    });

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    const target = document.getElementById(`page-${page}`);

    if (target) {
        target.classList.add("active");
    }

    const heading = document.getElementById("pageHeading");
    const breadcrumb = document.getElementById("pageBreadcrumb");

    if (heading) {
        heading.textContent = page === "overview"
            ? "Operations Overview"
            : pageNames[page];
    }

    if (breadcrumb) {
        breadcrumb.textContent = pageNames[page];
    }

    document.getElementById("sidebar")?.classList.remove("open");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    // Load the relevant operational data when a page is opened.
    if (page === "orders") loadOrders();
    if (page === "inventory") loadInventory();
}

document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
        navigateTo(button.dataset.page);
    });
});

document.querySelectorAll("[data-navigate]").forEach(button => {
    button.addEventListener("click", () => {
        navigateTo(button.dataset.navigate);
    });
});

document.getElementById("mobileMenu")
    ?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.toggle("open");
    });

// ==========================================
// METRICS AND CHARTS
// ==========================================

function renderMetrics() {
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

    return `
        <span class="risk-pill risk-${safeRisk.toLowerCase()}">
            ${safeRisk}
        </span>
    `;
}

function incidentRow(incident) {
    return `
        <tr>
            <td>
                <span class="id-text">${escapeHTML(incident.id)}</span>
            </td>
            <td>
                <span class="order-text">${escapeHTML(incident.order)}</span>
            </td>
            <td>${escapeHTML(incident.type.replaceAll("_", " "))}</td>
            <td>${riskBadge(incident.risk)}</td>
            <td>
                <span class="status-pill">${escapeHTML(incident.status)}</span>
            </td>
            <td>
                <button class="row-action"
                                        data-detail="${escapeHTML(incident.id)}">
                    View details →
                </button>
            </td>
        </tr>
    `;
}

function renderRecentIncidents() {
    const element = document.getElementById("recentIncidents");

    if (element) {
        element.innerHTML = incidents.slice(0, 5)
            .map(incidentRow)
            .join("");
    }
}

function renderIncidentTable() {
    const search = (
        document.getElementById("incidentSearch")?.value || ""
    ).trim().toLowerCase();

    const risk = document.getElementById("riskFilter")?.value || "ALL";
    const type = document.getElementById("typeFilter")?.value || "ALL";

    const table = document.getElementById("incidentTable");

    if (!table) return;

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

    setText(
        "incidentCount",
        `Showing ${filtered.length} of ${incidents.length} incidents`
    );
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

    setText(
        "modalTitle",
        `${incident.id} — ${incident.order}`
    );

    const content = document.getElementById("modalContent");

    if (!content) return;

    content.innerHTML = `
        <div class="detail-section">
            <h4>Incident classification</h4>
            <p>
                ${escapeHTML(incident.type.replaceAll("_", " "))}
                · ${escapeHTML(incident.risk)}
            </p>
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
        if (event.target.id === "incidentModal") {
            closeModal();
        }
    });

document.getElementById("investigateFromModal")
    ?.addEventListener("click", () => {
        const incident = incidents.find(
            item => item.id === selectedIncidentId
        );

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
// ==========================================

function addChatMessage(text, sender) {
    const chatArea = document.getElementById("chatArea");

    if (!chatArea) return null;

    const message = document.createElement("div");
    message.className = `chat-message ${sender}-message`;

    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.textContent = sender === "user" ? "You" : "✳";

    const content = document.createElement("div");
    content.className = "message-content";

    const heading = document.createElement("strong");
    heading.textContent = sender === "user"
        ? "You"
        : "OpsBridge Assistant";

    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    content.append(heading, paragraph);
    message.append(avatar, content);

    chatArea.appendChild(message);
    chatArea.scrollTop = chatArea.scrollHeight;

    return paragraph;
}

async function askLiveAssistant(question) {
    const data = await apiRequest("/chat", {
        method: "POST",
        body: JSON.stringify({ question })
    });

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

        const submitButton = chatForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) submitButton.disabled = true;

        const statusParagraph = addChatMessage(
            "Investigating with the live OpsBridge AI agent…",
            "assistant"
        );

        try {
            const answer = await askLiveAssistant(question);

            if (statusParagraph) {
                statusParagraph.textContent = answer;
            }

        } catch (error) {
            console.error("Live AI chat failed:", error);

            if (statusParagraph) {
                statusParagraph.textContent =
                    `Live AI request failed. ${error.message}`;
            }

        } finally {
            if (submitButton) submitButton.disabled = false;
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
// DATA MANAGEMENT — FILE UPLOAD
// ==========================================
   // ==========================================
// DATASET TEMPLATES
// ==========================================

function downloadDatasetTemplate(filename, headers, rows) {
    const csv = [
        headers.join(","),
        ...rows.map(row => row.join(","))
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Orders template
document.getElementById("downloadOrdersTemplate")
    ?.addEventListener("click", () => {
        downloadDatasetTemplate(
            "OpsBridge_Orders_Template.csv",
            ["order_id", "quantity"],
            [
                ["ORD-1001", "100"],
                ["ORD-1002", "50"]
            ]
        );
    });

// Inventory template
document.getElementById("downloadInventoryTemplate")
    ?.addEventListener("click", () => {
        downloadDatasetTemplate(
            "OpsBridge_Inventory_Template.csv",
            ["order_id", "available_quantity"],
            [
                ["ORD-1001", "100"],
                ["ORD-1002", "50"]
            ]
        );
    });

// Dispatch template
document.getElementById("downloadDispatchTemplate")
    ?.addEventListener("click", () => {
        downloadDatasetTemplate(
            "OpsBridge_Dispatch_Template.csv",
            ["order_id", "dispatched_quantity"],
            [
                ["ORD-1001", "80"],
                ["ORD-1002", "50"]
            ]
        );
    });

// ==========================================
// DRAG AND DROP FILE SELECTION
// ==========================================

[
    { input: "ordersFile", status: "ordersStatus" },
    { input: "inventoryFile", status: "inventoryStatus" },
    { input: "dispatchFile", status: "dispatchStatus" }
].forEach(({ input, status }) => {
    const fileInput = document.getElementById(input);
    const statusElement = document.getElementById(status);
    const dropzone = fileInput?.closest(".upload-dropzone");

    if (!fileInput || !dropzone) return;

    fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];

        if (file && statusElement) {
            statusElement.textContent =
                `Selected: ${file.name} · ${(file.size / 1024).toFixed(1)} KB`;
        }
    });

    ["dragenter", "dragover"].forEach(eventName => {
        dropzone.addEventListener(eventName, event => {
            event.preventDefault();
            dropzone.classList.add("is-dragging");
        });
    });

    ["dragleave", "drop"].forEach(eventName => {
        dropzone.addEventListener(eventName, event => {
            event.preventDefault();
            dropzone.classList.remove("is-dragging");
        });
    });

    dropzone.addEventListener("drop", event => {
        const files = event.dataTransfer?.files;

        if (!files || !files.length) return;

        fileInput.files = files;
        fileInput.dispatchEvent(new Event("change", {
            bubbles: true
        }));
    });
});     

async function uploadDataset(type, inputId, statusId, buttonId) {
    const input = document.getElementById(inputId);
    const status = document.getElementById(statusId);
    const button = document.getElementById(buttonId);

    if (!input || !input.files || !input.files.length) {
        if (status) status.textContent = "Please select a file first.";
        return;
          }

    const file = input.files[0];

    const allowedExtensions = [
        ".csv",
        ".xlsx",
        ".xls",
        ".json"
    ];

    const extension = file.name
        .toLowerCase()
        .slice(file.name.lastIndexOf("."));

    if (!allowedExtensions.includes(extension)) {
        if (status) status.textContent = "Unsupported file format.";
        return;
    }

    if (file.size > 15 * 1024 * 1024) {
        if (status) status.textContent = "File exceeds the 15 MB limit.";
        return;
    }

    const formData = new FormData();

    formData.append("dataset_type", type);
    formData.append("file", file);

    if (button) button.disabled = true;
    if (status) status.textContent = "Uploading...";

    try {
        const result = await apiRequest("/datasets/upload", {
            method: "POST",
            body: formData
        });

        uploadedDatasets.add(type);

        if (status) {
            status.textContent =
                `Uploaded successfully · ${result.rows ?? "?"} rows`;
        }

        updateUploadReadiness();

    } catch (error) {
        uploadedDatasets.delete(type);

        if (status) {
            status.textContent = `Upload failed: ${error.message}`;
        }

        updateUploadReadiness();

        console.error(`Upload ${type} failed:`, error);

    } finally {
        if (button) button.disabled = false;
    }
}

function updateUploadReadiness() {
    const status = document.getElementById("analysisStatus");
    const analyseButton = document.getElementById("analyseUploadedData");

    const required = ["orders", "inventory", "dispatch"];

    const remaining = required.filter(
        type => !uploadedDatasets.has(type)
    );

    if (status) {
        status.textContent = remaining.length
            ? `Still required: ${remaining.join(", ")}`
            : "All three datasets uploaded. Ready for analysis.";
    }

    if (analyseButton) {
        analyseButton.disabled = remaining.length !== 0;
    }
}

document.getElementById("uploadOrders")
    ?.addEventListener("click", () => {
        uploadDataset(
            "orders",
            "ordersFile",
            "ordersStatus",
            "uploadOrders"
        );
    });

document.getElementById("uploadInventory")
    ?.addEventListener("click", () => {
        uploadDataset(
            "inventory",
            "inventoryFile",
            "inventoryStatus",
            "uploadInventory"
        );
    });

document.getElementById("uploadDispatch")
    ?.addEventListener("click", () => {
        uploadDataset(
            "dispatch",
            "dispatchFile",
            "dispatchStatus",
            "uploadDispatch"
        );
    });

document.getElementById("analyseUploadedData")
    ?.addEventListener("click", async () => {
        const status = document.getElementById("analysisStatus");
        const button = document.getElementById("analyseUploadedData");

        if (uploadedDatasets.size !== 3) {
            if (status) {
                status.textContent =
                    "Please upload orders, inventory and dispatch first.";
            }
            return;
        }

        button.disabled = true;

        if (status) {
            status.textContent = "Analysing uploaded data...";
        }

        try {
            const result = await apiRequest("/datasets/analyze", {
                method: "POST"
            });

            if (status) {
                status.textContent =
                    `Analysis complete · ${result.orders_checked ?? "?"} orders checked · ` +
                    `${result.exceptions_detected ?? "?"} exceptions detected.`;
            }

            await loadRealIncidents();
            navigateTo("incidents");

        } catch (error) {
            console.error("Dataset analysis failed:", error);

            if (status) {
                status.textContent = `Analysis failed: ${error.message}`;
            }

        } finally {
            button.disabled = false;
            updateUploadReadiness();
        }
    });

// ==========================================
// GOOGLE SHEETS — OPERATIONAL DATA SYNC
// ==========================================

async function syncGoogleSheets() {
    const button = document.getElementById("syncGoogleSheets");
    const status = document.getElementById("googleSheetsStatus");

    if (!button || !status) return;

    button.disabled = true;
    button.textContent = "Synchronising...";

    status.textContent =
        "Connecting to Google Sheets and importing operational data...";

    try {
        const result = await apiRequest(
            "/datasets/google-sheets/sync",
            { method: "POST" }
        );

        const rows = result.imported_rows || {};

        status.textContent =
            `Sync successful! Orders: ${rows.Orders ?? 0}, ` +
            `Inventory: ${rows.Inventory ?? 0}, ` +
            `Dispatch: ${rows.Dispatch ?? 0}. ` +
            `Incidents detected: ${result.exceptions_detected ?? 0}.`;

        console.info("[OpsBridge] Google Sheets sync:", result);

        await loadRealIncidents();
        navigateTo("incidents");

    } catch (error) {
        console.error("Google Sheets sync failed:", error);

        status.textContent = `Sync failed: ${error.message}`;

    } finally {
        button.disabled = false;
        button.textContent = "Sync Google Sheets →";
    }
}

document.getElementById("syncGoogleSheets")
    ?.addEventListener("click", syncGoogleSheets);

// ==========================================
// ORDERS MANAGEMENT
// ==========================================

function normalizeOrder(order) {
    return {
        id: order.order_id || order.id || order.reference || "Unknown",
        status: String(order.status || "UNKNOWN").toUpperCase(),
        created: order.created_at || order.created_on || order.timestamp || null,
        customer: order.customer_name || order.customer || "—"
    };
}

function renderOrderMetrics(orders) {
    const normalized = orders.map(normalizeOrder);

    setText("ordersTotalMetric", normalized.length);

    setText(
        "ordersCreatedMetric",
        normalized.filter(o => o.status === "CREATED").length
    );

    setText(
        "ordersConfirmedMetric",
        normalized.filter(o => o.status === "CONFIRMED").length
    );

    setText(
        "ordersCancelledMetric",
        normalized.filter(o => o.status === "CANCELLED").length
    );
}

function renderOrders(orders) {
    const table = document.getElementById("ordersDashboardTable");

    if (!table) return;

    if (!orders.length) {
        table.innerHTML = `
            <tr>
                <td colspan="4">No orders found in the backend.</td>
            </tr>
        `;
        renderOrderMetrics([]);
        return;
    }

    const normalized = orders.map(normalizeOrder);

    table.innerHTML = normalized.map(order => `
        <tr>
            <td>
                <strong>${escapeHTML(order.id)}</strong>
            </td>
            <td>
                <span class="status-pill">${escapeHTML(order.status)}</span>
            </td>
            <td>${escapeHTML(formatDate(order.created))}</td>
            <td>
                <span class="muted">API managed</span>
            </td>
        </tr>
    `).join("");

    renderOrderMetrics(orders);
}

async function loadOrders() {
    const status = document.getElementById("ordersDashboardStatus");
    const button = document.getElementById("refreshOrders");

    if (status) status.textContent = "Loading orders...";

    if (button) button.disabled = true;

    try {
        const payload = await apiRequest("/operations/orders");

        liveOrders = getFirstArray(payload, [
            "orders",
            "items",
            "records",
            "results"
        ]);

        renderOrders(liveOrders);

        if (status) {
            status.textContent =
                `${liveOrders.length} order records loaded from the operations backend.`;
        }

    } catch (error) {
        console.error("Orders API failed:", error);

        if (status) {
            status.textContent =
                `Unable to load orders: ${error.message}`;
        }

        setHTML(
            "ordersDashboardTable",
            `<tr><td colspan="4">Orders could not be loaded. Check the API response.</td></tr>`
        );

    } finally {
        if (button) button.disabled = false;
    }
  }

document.getElementById("refreshOrders")
    ?.addEventListener("click", loadOrders);

// ==========================================
// INVENTORY — WAREHOUSE REGISTRY
// ==========================================

function normalizeWarehouse(warehouse) {
    return {
        id: warehouse.warehouse_id || warehouse.id || "—",
        name: warehouse.warehouse_name || warehouse.name || "Unnamed warehouse",
        city: warehouse.city || "—",
        active: warehouse.active ?? warehouse.is_active ?? true
    };
}

function renderWarehouses(warehouses) {
    const table = document.getElementById("warehouseDashboardTable");

    if (!table) return;

    if (!warehouses.length) {
        table.innerHTML = `
            <tr>
                <td colspan="4">No warehouses found.</td>
            </tr>
        `;
        return;
    }

    table.innerHTML = warehouses.map(item => {
        const warehouse = normalizeWarehouse(item);
        const active = warehouse.active === true ||
            String(warehouse.active).toLowerCase() === "true" ||
            warehouse.active === 1;

        return `
            <tr>
                <td><strong>${escapeHTML(warehouse.id)}</strong></td>
                <td>${escapeHTML(warehouse.name)}</td>
                <td>${escapeHTML(warehouse.city)}</td>
                <td>
                    <span class="status-pill">
                        ${active ? "ACTIVE" : "INACTIVE"}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

// ==========================================
// INVENTORY — STOCK AVAILABILITY
// ==========================================

function normalizeStock(record) {
    const available = Number(
        record.available_quantity ??
        record.available ??
        record.quantity ??
        0
    );

    const reserved = Number(
        record.reserved_quantity ??
        record.reserved ??
        0
    );

    const sellable = record.sellable_quantity !== undefined
        ? Number(record.sellable_quantity)
        : available - reserved;

    return {
        product: record.product_id || record.sku || "—",
        warehouse: record.warehouse_id || "—",
        available,
        reserved,
        sellable
    };
}

function renderStock(stock) {
    const table = document.getElementById("stockDashboardTable");

    if (!table) return;

    if (!stock.length) {
        table.innerHTML = `
            <tr>
                <td colspan="5">No stock records found.</td>
            </tr>
        `;

        setText("stockDashboardStatus", "No stock records returned.");
        return;
    }

    table.innerHTML = stock.map(item => {
        const record = normalizeStock(item);

        return `
            <tr>
                <td><strong>${escapeHTML(record.product)}</strong></td>
                <td>${escapeHTML(record.warehouse)}</td>
                <td>${record.available}</td>
                <td>${record.reserved}</td>
                <td><strong>${record.sellable}</strong></td>
            </tr>
        `;
    }).join("");

    const totalProducts = new Set(
        stock.map(item => normalizeStock(item).product)
    ).size;

    const totalAvailable = stock.reduce(
        (sum, item) => sum + normalizeStock(item).available,
        0
    );

    const totalReserved = stock.reduce(
        (sum, item) => sum + normalizeStock(item).reserved,
        0
    );

    setText(
        "stockDashboardStatus",
        `${stock.length} stock records · ${totalProducts} products · ` +
        `${totalAvailable} total on-hand units · ${totalReserved} reserved units`
    );
}

// ==========================================
// LOAD INVENTORY AND WAREHOUSES
// ==========================================

async function loadInventory() {
    const warehouseStatus = document.getElementById(
        "warehouseDashboardStatus"
    );

    const stockStatus = document.getElementById(
        "stockDashboardStatus"
    );

    const warehouseButton = document.getElementById("refreshWarehouses");
    const stockButton = document.getElementById("refreshStock");

    if (warehouseStatus) {
        warehouseStatus.textContent = "Loading warehouses...";
    }

    if (stockStatus) {
        stockStatus.textContent = "Loading stock records...";
    }

    if (warehouseButton) warehouseButton.disabled = true;
    if (stockButton) stockButton.disabled = true;

    const results = await Promise.allSettled([
        apiRequest("/operations/inventory/warehouses"),
        apiRequest("/operations/inventory/stock")
    ]);

    if (results[0].status === "fulfilled") {
        liveWarehouses = getFirstArray(results[0].value, [
            "warehouses",
            "items",
            "records",
            "results"
        ]);

        renderWarehouses(liveWarehouses);

        if (warehouseStatus) {
            warehouseStatus.textContent =
                `${liveWarehouses.length} warehouses loaded from the backend.`;
        }

    } else {
        console.error("Warehouse API failed:", results[0].reason);

        if (warehouseStatus) {
            warehouseStatus.textContent =
                `Warehouse loading failed: ${results[0].reason.message}`;
        }
    }

    if (results[1].status === "fulfilled") {
        liveStock = getFirstArray(results[1].value, [
            "stock",
            "inventory",
            "items",
            "records",
            "results"
        ]);

        renderStock(liveStock);

    } else {
        console.error("Stock API failed:", results[1].reason);

        if (stockStatus) {
            stockStatus.textContent =
                `Stock loading failed: ${results[1].reason.message}`;
        }
    }

    if (warehouseButton) warehouseButton.disabled = false;
    if (stockButton) stockButton.disabled = false;
}

document.getElementById("refreshWarehouses")
    ?.addEventListener("click", loadInventory);

document.getElementById("refreshStock")
    ?.addEventListener("click", loadInventory);

// ==========================================
// GOOGLE SHEETS — WAREHOUSE SYNC
// ==========================================

async function syncWarehouseSheets() {
    const button = document.getElementById("syncWarehouseSheets");
    const status = document.getElementById("warehouseSyncStatus");

    if (!button || !status) return;

    button.disabled = true;
    button.textContent = "Synchronising...";

    status.textContent =
        "Reading Warehouses and WarehouseInventory tabs...";

    try {
        const result = await apiRequest(
            "/operations/routing/sync-google-sheets",
            { method: "POST" }
        );

        status.textContent =
            `Sync successful · ${result.warehouses_synced ?? 0} warehouses · ` +
            `${result.inventory_records_processed ?? 0} inventory records · ` +
            `${result.records_added ?? 0} added · ` +
            `${result.records_updated ?? 0} updated · ` +
            `${result.records_unchanged ?? 0} unchanged. ` +
            `Reservations preserved: ${result.reservations_preserved ? "Yes" : "Not confirmed"}.`;

        console.info("[OpsBridge] Warehouse sync completed:", result);

        await loadInventory();

    } catch (error) {
        console.error("Warehouse Google Sheets sync failed:", error);

        status.textContent =
            `Warehouse sync failed: ${error.message}`;

    } finally {
        button.disabled = false;
        button.textContent = "Sync Warehouse Data →";
    }
}

document.getElementById("syncWarehouseSheets")
    ?.addEventListener("click", syncWarehouseSheets);

// ==========================================
// SMART WAREHOUSE ROUTING
// ==========================================

function renderRoutingRecommendation(result) {
    const container = document.getElementById("routingRecommendation");

    if (!container) return;

    const allocations = Array.isArray(result.allocations)
        ? result.allocations
        : [];

    const decision = result.decision || "NO_DECISION";
    const environment = result.environment || "SIMULATED";

    const decisionLabel = decision.replaceAll("_", " ");

    const allocationRows = allocations.length
        ? allocations.map(item => `
            <tr>
                <td>
                    <strong>${escapeHTML(item.warehouse_name || item.warehouse_id)}</strong>
                    <p class="muted">${escapeHTML(item.city || "")}</p>
                </td>
                <td><strong>${Number(item.allocated_quantity ?? 0)}</strong></td>
                <td>${Number(item.delivery_hours ?? 0)} hours</td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="3">No warehouse allocation was recommended.</td>
            </tr>
        `;

    container.innerHTML = `
        <div class="metric-grid">

            <div class="metric-card">
                <div class="metric-top">
                    <span>Decision</span>
                    <span class="metric-symbol purple">⇄</span>
                </div>
                <div class="metric-value" style="font-size:20px">
                    ${escapeHTML(decisionLabel)}
                </div>
                <div class="metric-foot">${escapeHTML(environment)} environment</div>
            </div>

            <div class="metric-card">
                            <div class="metric-top">
                    <span>Product</span>
                    <span class="metric-symbol blue">▣</span>
                </div>
                <div class="metric-value" style="font-size:20px">
                    ${escapeHTML(result.product_id || "—")}
                </div>
                <div class="metric-foot">Requested product</div>
            </div>

            <div class="metric-card">
                <div class="metric-top">
                    <span>Required quantity</span>
                    <span class="metric-symbol orange">#</span>
                </div>
                <div class="metric-value">
                    ${Number(result.required_quantity ?? 0)}
                </div>
                <div class="metric-foot">Requested units</div>
            </div>

            <div class="metric-card">
                <div class="metric-top">
                    <span>Split fulfilment</span>
                    <span class="metric-symbol purple">⇄</span>
                </div>
                <div class="metric-value" style="font-size:20px">
                    ${result.split_required ? "YES" : "NO"}
                </div>
                <div class="metric-foot">Multiple warehouses required</div>
            </div>

        </div>

        <div class="detail-section">
            <h4>Recommended warehouse allocation</h4>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>WAREHOUSE</th>
                            <th>ALLOCATED QUANTITY</th>
                            <th>DELIVERY ESTIMATE</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allocationRows}
                    </tbody>
                </table>
            </div>
        </div>

        <div class="detail-section">
            <h4>Destination and service level</h4>
            <p>
                Destination: <strong>${escapeHTML(result.destination_city || "—")}</strong>
            </p>
            <p>
                Maximum delivery time:
                <strong>${Number(result.max_delivery_hours ?? 0)} hours</strong>
            </p>
        </div>

        <div class="detail-section">
            <h4>Execution status</h4>
            <p>
                <strong>${escapeHTML(result.execution_status || "NOT_EXECUTED")}</strong>
            </p>
            <p class="muted">
                This is a recommendation. Inventory has not been reserved
                and no shipment has been created.
            </p>
        </div>
    `;

    setText(
        "routingExecutionStatus",
        `Execution status: ${result.execution_status || "NOT_EXECUTED"}`
    );
}

function renderRoutingWarehouseOptions(options) {
    const table = document.getElementById("routingWarehouseTable");

    if (!table) return;

    if (!Array.isArray(options) || options.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="5">No warehouse evaluation data returned.</td>
            </tr>
        `;
        return;
    }

    table.innerHTML = options.map(item => {
        const meetsSla = Boolean(item.meets_sla);
        const eligible = Boolean(item.eligible);

        return `
            <tr>
                <td>
                    <strong>${escapeHTML(item.warehouse_name || item.warehouse_id || "—")}</strong>
                    <p class="muted">${escapeHTML(item.city || "")}</p>
                </td>

                <td>${Number(item.sellable_quantity ?? 0)}</td>

                <td>${Number(item.delivery_hours ?? 0)} hours</td>

                <td>
                    <span class="status-pill">
                        ${meetsSla ? "MEETS SLA" : "OUTSIDE SLA"}
                    </span>
                </td>

                <td>
                    <span class="status-pill">
                        ${eligible ? "ELIGIBLE" : "NOT ELIGIBLE"}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

async function generateRoutingRecommendation() {
    const button = document.getElementById("generateRouting");
    const status = document.getElementById("routingDashboardStatus");

    const productId = document.getElementById("routeProductId")?.value.trim();
    const quantity = Number(
        document.getElementById("routeQuantity")?.value
    );

    const destination = document.getElementById("routeDestination")?.value.trim();

    const sla = Number(
        document.getElementById("routeSla")?.value
    );

    if (!productId) {
        if (status) status.textContent = "Enter a product ID.";
        return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        if (status) status.textContent =
            "Enter a valid positive whole-number quantity.";
        return;
    }

    if (!destination) {
        if (status) status.textContent = "Enter a destination city.";
        return;
    }

    if (!Number.isFinite(sla) || sla <= 0) {
        if (status) status.textContent =
            "Enter a valid maximum delivery time.";
        return;
    }

    if (button) {
        button.disabled = true;
        button.textContent = "Evaluating warehouses...";
    }

    if (status) {
        status.textContent =
            "Checking inventory availability and delivery SLA...";
    }

    setHTML(
        "routingRecommendation",
        `<p class="muted">Generating recommendation...</p>`
    );

    setHTML(
        "routingWarehouseTable",
        `<tr><td colspan="5">Evaluating warehouses...</td></tr>`
    );

    try {
        const result = await apiRequest("/operations/routing/recommend", {
            method: "POST",
            body: JSON.stringify({
                product_id: productId,
                quantity,
                destination_city: destination,
                max_delivery_hours: sla
            })
        });

        renderRoutingRecommendation(result);

        renderRoutingWarehouseOptions(result.warehouse_options || []);

        if (status) {
            status.textContent =
                `Recommendation generated successfully for ${productId}.`;
        }

        console.info(
            "[OpsBridge] Routing recommendation:",
            result
        );

    } catch (error) {
        console.error("Routing recommendation failed:", error);

        if (status) {
            status.textContent =
                `Routing request failed: ${error.message}`;
        }

        setHTML(
            "routingRecommendation",
            `<p class="muted">Unable to generate recommendation. Check the backend response.</p>`
        );

        setHTML(
            "routingWarehouseTable",
            `<tr><td colspan="5">Routing evaluation failed.</td></tr>`
        );

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Generate Routing Recommendation →";
        }
    }
}

document.getElementById("generateRouting")
    ?.addEventListener("click", generateRoutingRecommendation);

// ==========================================
// DASHBOARD REFRESH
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

// ==========================================
// APPLICATION INITIALIZATION
// ==========================================

async function initializeDashboard() {
    refreshDashboard();
    updateUploadReadiness();

    // Load incident data.
    await loadRealIncidents();

    // Operational sections load when opened.
    console.info("[OpsBridge] Frontend initialized.");
}

        // Keep commonly used functions available to any HTML inline handlers.
        window.navigateTo = navigateTo;
        window.openIncident = openIncident;
        window.closeModal = closeModal;
        window.loadRealIncidents = loadRealIncidents;
        window.loadOrders = loadOrders;
        window.loadInventory = loadInventory;
        window.syncGoogleSheets = syncGoogleSheets;
        window.generateRoutingRecommendation = generateRoutingRecommendation;

        initializeDashboard();
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startOpsBridge, { once: true });
    } else {
        startOpsBridge();
    }
})();
