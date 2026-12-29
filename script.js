
// ==========================================
// OPSBRIDGE AI — FRONTEND APPLICATION
// ==========================================

const incidents = [
    {
        id: "EXC-0001",
        order: "ORD-1002",
        type: "DUPLICATE_DISPATCH",
        risk: "HIGH",
        status: "Investigation Required",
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
        status: "Investigation Required",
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
        status: "Investigation Required",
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
        status: "Investigation Required",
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
        status: "Investigation Required",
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

let selectedIncidentId = null;

// ==========================================
// NAVIGATION
// ==========================================

const pageNames = {
    overview: "Overview",
    incidents: "Incident Monitoring",
    investigation: "AI Investigation",
    knowledge: "Knowledge Base",
    history: "Incident History"
};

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

    document.getElementById(`page-${page}`).classList.add("active");

    document.getElementById("pageHeading").textContent =
        page === "overview" ? "Operations Overview" : pageNames[page];

    document.getElementById("pageBreadcrumb").textContent =
        pageNames[page];

    document.getElementById("sidebar").classList.remove("open");

    window.scrollTo({ top: 0, behavior: "smooth" });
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

document.getElementById("mobileMenu").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
});

// ==========================================
// METRICS
// ==========================================

function renderMetrics() {
    document.getElementById("totalIncidents").textContent =
        incidents.length;

    document.getElementById("criticalIncidents").textContent =
        incidents.filter(i => i.risk === "CRITICAL").length;

    document.getElementById("highIncidents").textContent =
        incidents.filter(i => i.risk === "HIGH").length;

    document.getElementById("affectedOrders").textContent =
        new Set(incidents.map(i => i.order)).size;

    document.getElementById("navIncidentCount").textContent =
        incidents.length;
}

// ==========================================
// RISK CHART
// ==========================================

function renderRiskChart() {
    const counts = {
        CRITICAL: incidents.filter(i => i.risk === "CRITICAL").length,
        HIGH: incidents.filter(i => i.risk === "HIGH").length,
        MEDIUM: incidents.filter(i => i.risk === "MEDIUM").length
    };

    const total = Math.max(incidents.length, 1);

    const chart = document.getElementById("riskChart");

    chart.innerHTML = Object.entries(counts).map(([risk, count]) => {
        const width = (count / total) * 100;
        const className = risk.toLowerCase();

        return `
            <div class="bar-row">
                <span>${risk}</span>
                <div class="bar-track">
                    <div class="bar-fill ${className}-fill"
                         style="width:${width}%"></div>
                </div>
                <strong>${count}</strong>
            </div>
        `;
    }).join("");
}

// ==========================================
// CATEGORY CHART
// ==========================================

function renderCategories() {
    const counts = {};

    incidents.forEach(incident => {
        counts[incident.type] = (counts[incident.type] || 0) + 1;
    });

    document.getElementById("categoryList").innerHTML =
        Object.entries(counts).map(([type, count]) => `
            <div class="category-row">
                <span>${type.replaceAll("_", " ")}</span>
                <span class="category-count">${count}</span>
            </div>
        `).join("");
}

// ==========================================
// INCIDENT TABLE
// ==========================================

function riskBadge(risk) {
    return `<span class="risk-pill risk-${risk.toLowerCase()}">${risk}</span>`;
}

function incidentRow(incident) {
    return `
        <tr>
            <td><span class="id-text">${incident.id}</span></td>
            <td><span class="order-text">${incident.order}</span></td>
            <td>${incident.type.replaceAll("_", " ")}</td>
            <td>${riskBadge(incident.risk)}</td>
            <td><span class="status-pill">${incident.status}</span></td>
            <td><button class="row-action" data-detail="${incident.id}">View details →</button></td>
        </tr>
    `;
}

function renderRecentIncidents() {
    document.getElementById("recentIncidents").innerHTML =
        incidents.slice(0, 5).map(incidentRow).join("");
}

function renderIncidentTable() {
    const search = document.getElementById("incidentSearch")
        .value.trim().toLowerCase();

    const risk = document.getElementById("riskFilter").value;
    const type = document.getElementById("typeFilter").value;

    const filtered = incidents.filter(incident => {
        const matchesSearch =
            incident.id.toLowerCase().includes(search) ||
            incident.order.toLowerCase().includes(search) ||
            incident.type.toLowerCase().includes(search);

        const matchesRisk = risk === "ALL" || incident.risk === risk;
        const matchesType = type === "ALL" || incident.type === type;

        return matchesSearch && matchesRisk && matchesType;
    });

    document.getElementById("incidentTable").innerHTML =
        filtered.length
            ? filtered.map(incidentRow).join("")
            : `<tr><td colspan="6">No matching incidents found.</td></tr>`;

    document.getElementById("incidentCount").textContent =
        `Showing ${filtered.length} of ${incidents.length} incidents`;
}

document.getElementById("incidentSearch")
    .addEventListener("input", renderIncidentTable);

document.getElementById("riskFilter")
    .addEventListener("change", renderIncidentTable);

document.getElementById("typeFilter")
    .addEventListener("change", renderIncidentTable);

function renderHistory() {
    document.getElementById("historyTable").innerHTML =
        incidents.map(incidentRow).join("");
}

// ==========================================
// INCIDENT DETAILS
// ==========================================

function openIncident(id) {
    const incident = incidents.find(i => i.id === id);
    if (!incident) return;

    selectedIncidentId = id;

    document.getElementById("modalTitle").textContent =
        `${incident.id} — ${incident.order}`;

    document.getElementById("modalContent").innerHTML = `
        <div class="detail-section">
            <h4>Incident classification</h4>
            <p>${incident.type.replaceAll("_", " ")} · ${incident.risk}</p>
            <p>${incident.summary}</p>
        </div>

        <div class="detail-section">
            <h4>Available evidence</h4>
            <ul>
                ${incident.evidence.map(item => `<li>${item}</li>`).join("")}
            </ul>
        </div>

        <div class="detail-section">
            <h4>Possible cause (not verified)</h4>
            <p>${incident.cause}</p>
        </div>

        <div class="detail-section">
            <h4>Recommended investigation steps</h4>
            <ul>
                ${incident.actions.map(item => `<li>${item}</li>`).join("")}
            </ul>
        </div>

        <div class="detail-section">
            <h4>Related knowledge article</h4>
            <p>${incident.runbook}</p>
        </div>
    `;

    document.getElementById("incidentModal").classList.add("open");
}

document.addEventListener("click", event => {
    const button = event.target.closest("[data-detail]");

    if (button) {
        openIncident(button.dataset.detail);
    }
});

function closeModal() {
    document.getElementById("incidentModal").classList.remove("open");
}

document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("modalCloseButton").addEventListener("click", closeModal);

document.getElementById("incidentModal").addEventListener("click", event => {
    if (event.target.id === "incidentModal") closeModal();
});

document.getElementById("investigateFromModal").addEventListener("click", () => {
    const incident = incidents.find(i => i.id === selectedIncidentId);
    closeModal();
    navigateTo("investigation");

    if (incident) {
        document.getElementById("chatInput").value =
            `Investigate ${incident.order}`;
        document.getElementById("chatInput").focus();
    }
});

// ==========================================
// KNOWLEDGE BASE
// ==========================================

function renderKnowledge() {
    document.getElementById("knowledgeGrid").innerHTML =
        runbooks.map(book => `
            <div class="knowledge-card">
                <span class="kb-id">${book.id}</span>
                <h3>${book.title}</h3>
                <p>${book.description}</p>
                <span class="kb-tag">${book.tag}</span>
            </div>
        `).join("");
}

// ==========================================
// DEMONSTRATION CHAT ASSISTANT
// ==========================================

function addChatMessage(text, sender) {
    const chatArea = document.getElementById("chatArea");

    const message = document.createElement("div");
    message.className = `chat-message ${sender}-message`;

    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.textContent = sender === "user" ? "You" : "✳";

    const content = document.createElement("div");
    content.className = "message-content";

    const heading = document.createElement("strong");
    heading.textContent =
        sender === "user" ? "You" : "OpsBridge Assistant";

    const paragraph = document.createElement("p");
    paragraph.textContent = text;

    content.append(heading, paragraph);
    message.append(avatar, content);
    chatArea.appendChild(message);

    chatArea.scrollTop = chatArea.scrollHeight;
}

function demoAssistant(question) {
    const q = question.toLowerCase();

    if (q.includes("critical")) {
        const critical = incidents.filter(i => i.risk === "CRITICAL");

        return `Found ${critical.length} critical incidents: ${
            critical.map(i => `${i.id} (${i.order})`).join(", ")
        }. These require priority human review.`;
    }

    const orderMatch = question.toUpperCase().match(/ORD-\d+/);
    const incidentMatch = question.toUpperCase().match(/EXC-\d+/);

    let matches = [];

    if (incidentMatch) {
        matches = incidents.filter(i => i.id === incidentMatch[0]);
    } else if (orderMatch) {
        matches = incidents.filter(i => i.order === orderMatch[0]);
    }

    if (matches.length) {
        return matches.map(i =>
            `${i.id} — ${i.type.replaceAll("_", " ")} (${i.risk}). ` +
            `${i.summary} Evidence: ${i.evidence.join("; ")} ` +
            `Suggested next step: ${i.actions[0]}`
        ).join("\n\n");
    }

    return "I can currently look up the five sample incidents by order ID or incident ID, and list critical incidents. The real Groq-powered investigation agent will be connected through the Python backend in a later step.";
}

document.getElementById("chatForm").addEventListener("submit", event => {
    event.preventDefault();

    const input = document.getElementById("chatInput");
    const question = input.value.trim();

    if (!question) return;

    addChatMessage(question, "user");
    input.value = "";

    setTimeout(() => {
        addChatMessage(demoAssistant(question), "assistant");
    }, 250);
});

document.querySelectorAll("[data-question]").forEach(button => {
    button.addEventListener("click", () => {
        const input = document.getElementById("chatInput");
        input.value = button.dataset.question;
        document.getElementById("chatForm").requestSubmit();
    });
});

// ==========================================
// INITIALIZE APPLICATION
// ==========================================

function initializeDashboard() {
    renderMetrics();
    renderRiskChart();
    renderCategories();
    renderRecentIncidents();
    renderIncidentTable();
    renderHistory();
    renderKnowledge();
}

initializeDashboard();
