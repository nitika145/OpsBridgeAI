```javascript
            .map(incidentRow)
            .join("");
    }

    const source = document.getElementById("incidentDataSource");

    if (source) {
        source.textContent = usingLiveData
            ? "Live backend data"
            : "Demonstration data";
    }
}

function renderIncidentTable() {
    const element = document.getElementById("incidentTable");

    if (!element) return;

    element.innerHTML = incidents.map(incidentRow).join("");
}

function renderIncidentDetails(incidentId) {
    const incident = incidents.find(item => item.id === incidentId);

    if (!incident) return;

    selectedIncidentId = incidentId;

    setText("detailIncidentId", incident.id);
    setText("detailOrderId", incident.order);
    setText("detailType", incident.type.replaceAll("_", " "));
    setText("detailRisk", incident.risk);
    setText("detailSummary", incident.summary);
   setText("detailCause", incident.cause || "Not available");
setText("detailRunbook", incident.runbook || "Not available");

const evidence = document.getElementById("detailEvidence");
const actions = document.getElementById("detailActions");

if (evidence) {
    const items = Array.isArray(incident.evidence) ? incident.evidence : [];
    evidence.innerHTML = items.length
        ? items.map(item => `<li>${escapeHTML(item)}</li>`).join("")
        : "<li>No evidence available.</li>";
}

if (actions) {
    const items = Array.isArray(incident.actions) ? incident.actions : [];
    actions.innerHTML = items.length
        ? items.map(item => `<li>${escapeHTML(item)}</li>`).join("")
        : "<li>No recommended actions available.</li>";
}
    const modal = document.getElementById("incidentModal");

    if (modal) {
        modal.classList.add("open");
    }
}

document.addEventListener("click", event => {
    const detailButton = event.target.closest("[data-detail]");

    if (detailButton) {
        renderIncidentDetails(detailButton.dataset.detail);
    }

    if (
        event.target.matches("[data-close-modal]") ||
        event.target.classList.contains("modal-backdrop")
    ) {
        document.getElementById("incidentModal")
            ?.classList.remove("open");
    }
});

// ==========================================
// DASHBOARD REFRESH
// ==========================================

function refreshDashboard() {
    renderMetrics();
    renderRiskChart();
    renderCategories();
    renderRecentIncidents();
    renderIncidentTable();
    renderKnowledgeBase();
    renderIncidentHistory();
}

// ==========================================
// KNOWLEDGE BASE
// ==========================================

function renderKnowledgeBase() {
    const element = document.getElementById("knowledgeList");

    if (!element) return;

    element.innerHTML = runbooks.map(book => `
        <div class="knowledge-card">
            <div class="knowledge-icon">📘</div>
            <div>
                <strong>${escapeHTML(book.id)} · ${escapeHTML(book.title)}</strong>
                <p>${escapeHTML(book.description)}</p>
                <span class="knowledge-tag">${escapeHTML(book.tag)}</span>
            </div>
        </div>
    `).join("");
}

// ==========================================
// INCIDENT HISTORY
// ==========================================

function renderIncidentHistory() {
    const element = document.getElementById("historyTable");

    if (!element) return;

    element.innerHTML = incidents.map(incident => `
        <tr>
            <td>${escapeHTML(incident.id)}</td>
            <td>${escapeHTML(incident.order)}</td>
            <td>${escapeHTML(incident.type.replaceAll("_", " "))}</td>
            <td>${riskBadge(incident.risk)}</td>
            <td>${escapeHTML(incident.status)}</td>
            <td>${escapeHTML(incident.summary)}</td>
        </tr>
    `).join("");
}

// ==========================================
// DATA MANAGEMENT
// ==========================================

function setUploadStatus(message, isError = false) {
    const element = document.getElementById("uploadStatus");

    if (!element) return;

    element.textContent = message;
    element.classList.toggle("error", isError);
    element.classList.toggle("success", !isError);
}

async function uploadDataset() {
    const typeElement = document.getElementById("datasetType");
    const fileElement = document.getElementById("datasetFile");

    const datasetType = typeElement?.value;
    const file = fileElement?.files?.[0];

    if (!datasetType || !file) {
        setUploadStatus("Select a dataset type and choose a file.", true);
        return;
    }

    const formData = new FormData();

    formData.append("dataset_type", datasetType);
    formData.append("file", file);

    setUploadStatus("Uploading dataset...");

    try {
        const result = await apiRequest("/datasets/upload", {
            method: "POST",
            body: formData
        });

        uploadedDatasets.add(datasetType);

        setUploadStatus(
            result.message || `${datasetType} dataset uploaded successfully.`
        );

        await loadDatasetStatus();

    } catch (error) {
        console.error("Dataset upload failed:", error);
        setUploadStatus(error.message, true);
    }
}

async function loadDatasetStatus() {
    const element = document.getElementById("datasetStatus");

    try {
        const payload = await apiRequest("/datasets");
        const datasets = getFirstArray(payload, [
            "datasets",
            "uploaded_datasets",
            "items"
        ]);

        if (element) {
            if (!datasets.length) {
                element.innerHTML = `
                    <p class="muted">No datasets uploaded yet.</p>
                `;
            } else {
                element.innerHTML = datasets.map(dataset => `
                    <div class="dataset-row">
                        <span>${escapeHTML(dataset.dataset_type || dataset.type || "Dataset")}</span>
                        <span>${escapeHTML(dataset.filename || dataset.file_name || "Uploaded")}</span>
                        <span>${escapeHTML(dataset.status || "Available")}</span>
                    </div>
                `).join("");
            }
        }
    } catch (error) {
        console.error("Could not load dataset status:", error);

        if (element) {
            element.innerHTML = `
                <p class="muted">Dataset status is currently unavailable.</p>
            `;
        }
    }
}

async function analyzeUploadedData() {
    const button = document.getElementById("analyzeDataButton");

    if (button) {
        button.disabled = true;
        button.textContent = "Analyzing...";
    }

    setUploadStatus("Analyzing uploaded operational data...");

    try {
        const result = await apiRequest("/datasets/analyze", {
            method: "POST"
        });

        const count = result.incident_count ??
            result.total_incidents ??
            result.incidents?.length ??
            0;

        setUploadStatus(
            result.message ||
            `Analysis completed. ${count} incidents detected.`
        );

        await loadRealIncidents();

    } catch (error) {
        console.error("Dataset analysis failed:", error);
        setUploadStatus(error.message, true);

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Analyze Data";
        }
    }
}

document.getElementById("uploadDatasetButton")
    ?.addEventListener("click", uploadDataset);

document.getElementById("analyzeDataButton")
    ?.addEventListener("click", analyzeUploadedData);

// ==========================================
// GOOGLE SHEETS INTEGRATION
// ==========================================

async function syncGoogleSheets() {
    const button = document.getElementById("syncSheetsButton");
    const status = document.getElementById("sheetsSyncStatus");

    if (button) {
        button.disabled = true;
        button.textContent = "Syncing...";
    }

    if (status) {
        status.textContent = "Connecting to Google Sheets...";
    }

    try {
        const result = await apiRequest("/datasets/google-sheets/sync", {
            method: "POST"
        });

        if (status) {
            status.textContent = result.message ||
                "Google Sheets sync completed.";
        }

        await loadDatasetStatus();
        await loadRealIncidents();

    } catch (error) {
        console.error("Google Sheets sync failed:", error);

        if (status) {
            status.textContent = `Sync failed: ${error.message}`;
        }

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Sync Google Sheets";
        }
    }
}

document.getElementById("syncSheetsButton")
    ?.addEventListener("click", syncGoogleSheets);

// ==========================================
// AI INVESTIGATION CHAT
// ==========================================

function addChatMessage(role, message) {
    const container = document.getElementById("chatMessages");

    if (!container) return;

    const messageElement = document.createElement("div");

    messageElement.className = `chat-message ${role}`;

    const content = document.createElement("div");

    content.className = "chat-message-content";
    content.textContent = message;

    messageElement.appendChild(content);
    container.appendChild(messageElement);

    container.scrollTop = container.scrollHeight;
}

function formatAgentResponse(response) {
    if (typeof response === "string") return response;

    if (!response || typeof response !== "object") {
        return "The AI agent returned an empty response.";
    }

    const answer = response.answer ||
        response.response ||
        response.message ||
        response.reply;

    if (answer) return String(answer);

    const sections = [];

    if (response.incident_summary) {
        sections.push(`Incident summary:\n${response.incident_summary}`);
    }

    if (response.likely_root_cause) {
        sections.push(`Likely root cause:\n${response.likely_root_cause}`);
    }

    if (response.evidence_analysis) {
        sections.push(
            `Evidence:\n${toDisplayList(response.evidence_analysis).join("\n")}`
        );
    }

    if (response.recommended_actions) {
        sections.push(
            `Recommended actions:\n${toDisplayList(response.recommended_actions).join("\n")}`
        );
    }

    if (response.referenced_runbooks) {
        sections.push(
            `Runbooks:\n${normalizeRunbooks(response.referenced_runbooks)}`
        );
    }

    if (response.error) {
        sections.push(`Information:\n${response.error}`);
    }

    return sections.length
        ? sections.join("\n\n")
        : JSON.stringify(response, null, 2);
}

async function sendChatMessage() {
    const input = document.getElementById("chatInput");
    const button = document.getElementById("sendChatButton");

    const message = input?.value?.trim();

    if (!message) return;

    addChatMessage("user", message);

    input.value = "";

    if (button) {
        button.disabled = true;
        button.textContent = "Thinking...";
    }

    addChatMessage("assistant", "Investigating operational evidence...");

    const container = document.getElementById("chatMessages");
    const pendingMessage = container?.lastElementChild;

    try {
        const result = await apiRequest("/chat", {
            method: "POST",
            body: JSON.stringify({
                message
            })
        });

        const answer = formatAgentResponse(result);

        if (pendingMessage) {
            pendingMessage.querySelector(".chat-message-content").textContent =
                answer;
        }

    } catch (error) {
        console.error("AI investigation request failed:", error);

        if (pendingMessage) {
            pendingMessage.querySelector(".chat-message-content").textContent =
                `The AI investigation request failed: ${error.message}`;
        }

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Send";
        }
    }
}

document.getElementById("sendChatButton")
    ?.addEventListener("click", sendChatMessage);

document.getElementById("chatInput")
    ?.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendChatMessage();
        }
    });

// ==========================================
// ORDERS MANAGEMENT
// ==========================================

function renderOrdersTable(orders) {
    const element = document.getElementById("ordersTable");

    if (!element) return;

    if (!orders.length) {
        element.innerHTML = `
            <tr>
                <td colspan="6">No order records available.</td>
            </tr>
        `;
        return;
    }

    element.innerHTML = orders.map(order => `
        <tr>
            <td>${escapeHTML(displayValue(order.order_id || order.id))}</td>
            <td>${escapeHTML(displayValue(order.customer || order.customer_name))}</td>
            <td>${escapeHTML(displayValue(order.product || order.product_name))}</td>
            <td>${escapeHTML(displayValue(order.quantity))}</td>
            <td>${escapeHTML(displayValue(order.status))}</td>
            <td>${escapeHTML(formatDate(order.created_at || order.order_date))}</td>
        </tr>
    `).join("");
}

async function loadOrders() {
    const element = document.getElementById("ordersTable");

    if (element) {
        element.innerHTML = `
            <tr><td colspan="6">Loading orders...</td></tr>
        `;
    }

    try {
        const payload = await apiRequest("/operations/orders");

        liveOrders = getFirstArray(payload, [
            "orders",
            "items",
            "data"
        ]);

        renderOrdersTable(liveOrders);

    } catch (error) {
        console.error("Could not load orders:", error);

        if (element) {
            element.innerHTML = `
                <tr>
                    <td colspan="6">Orders endpoint unavailable: ${escapeHTML(error.message)}</td>
                </tr>
            `;
        }
    }
}

### Part 2 of 3

```javascript
// ==========================================
// INVENTORY AND WAREHOUSE MANAGEMENT
// ==========================================

function renderWarehouseTable(warehouses) {
    const element = document.getElementById("warehouseTable");

    if (!element) return;

    if (!warehouses.length) {
        element.innerHTML = `
            <tr>
                <td colspan="5">No warehouse records available.</td>
            </tr>
        `;
        return;
    }

    element.innerHTML = warehouses.map(warehouse => `
        <tr>
            <td>${escapeHTML(displayValue(warehouse.warehouse_id || warehouse.id))}</td>
            <td>${escapeHTML(displayValue(warehouse.name || warehouse.warehouse_name))}</td>
            <td>${escapeHTML(displayValue(warehouse.location))}</td>
            <td>${escapeHTML(displayValue(warehouse.capacity))}</td>
            <td>${escapeHTML(displayValue(warehouse.status))}</td>
        </tr>
    `).join("");
}

function renderStockTable(stock) {
    const element = document.getElementById("stockTable");

    if (!element) return;

    if (!stock.length) {
        element.innerHTML = `
            <tr>
                <td colspan="5">No inventory records available.</td>
            </tr>
        `;
        return;
    }

    element.innerHTML = stock.map(item => `
        <tr>
            <td>${escapeHTML(displayValue(item.product_id || item.sku))}</td>
            <td>${escapeHTML(displayValue(item.product_name || item.name))}</td>
            <td>${escapeHTML(displayValue(item.warehouse_id))}</td>
            <td>${escapeHTML(displayValue(item.quantity || item.available_quantity))}</td>
            <td>${escapeHTML(displayValue(item.status))}</td>
        </tr>
    `).join("");
}

async function loadInventory() {
    const warehouseElement = document.getElementById("warehouseTable");
    const stockElement = document.getElementById("stockTable");

    if (warehouseElement) {
        warehouseElement.innerHTML = `
            <tr><td colspan="5">Loading warehouses...</td></tr>
        `;
    }

    if (stockElement) {
        stockElement.innerHTML = `
            <tr><td colspan="5">Loading inventory...</td></tr>
        `;
    }

    try {
        const [warehousePayload, stockPayload] = await Promise.all([
            apiRequest("/operations/inventory/warehouses"),
            apiRequest("/operations/inventory/stock")
        ]);

        liveWarehouses = getFirstArray(warehousePayload, [
            "warehouses",
            "items",
            "data"
        ]);

        liveStock = getFirstArray(stockPayload, [
            "stock",
            "inventory",
            "items",
            "data"
        ]);

        renderWarehouseTable(liveWarehouses);
        renderStockTable(liveStock);

    } catch (error) {
        console.error("Could not load inventory:", error);

        if (warehouseElement) {
            warehouseElement.innerHTML = `
                <tr>
                    <td colspan="5">Warehouse data unavailable: ${escapeHTML(error.message)}</td>
                </tr>
            `;
        }

        if (stockElement) {
            stockElement.innerHTML = `
                <tr>
                    <td colspan="5">Inventory data unavailable.</td>
                </tr>
            `;
        }
    }
}

// ==========================================
// SMART WAREHOUSE ROUTING
// ==========================================

function setRoutingStatus(message, isError = false) {
    const element = document.getElementById("routingStatus");

    if (!element) return;

    element.textContent = message;
    element.classList.toggle("error", isError);
    element.classList.toggle("success", !isError);
}

function renderRoutingRecommendations(recommendations) {
    const element = document.getElementById("routingResults");

    if (!element) return;

    const items = getFirstArray(recommendations, [
        "recommendations",
        "routes",
        "results",
        "items"
    ]);

    if (!items.length) {
        element.innerHTML = `
            <p class="muted">No routing recommendations returned.</p>
        `;
        return;
    }

    element.innerHTML = items.map((item, index) => `
        <div class="routing-card">
            <div class="routing-card-header">
                <strong>Recommendation ${index + 1}</strong>
                <span class="status-pill">
                    ${escapeHTML(displayValue(item.status, "Suggested"))}
                </span>
            </div>

            <div class="routing-card-body">
                <p>
                    <strong>Warehouse:</strong>
                    ${escapeHTML(displayValue(item.warehouse_name || item.warehouse_id))}
                </p>

                <p>
                    <strong>Order:</strong>
                    ${escapeHTML(displayValue(item.order_id))}
                </p>

                <p>
                    <strong>Distance:</strong>
                    ${escapeHTML(displayValue(item.distance))}
                </p>

                <p>
                    <strong>Reason:</strong>
                    ${escapeHTML(displayValue(item.reason || item.explanation))}
                </p>
            </div>
        </div>
    `).join("");
}

async function recommendWarehouseRoute() {
    const orderInput = document.getElementById("routingOrderId");
    const button = document.getElementById("recommendRouteButton");

    const orderId = orderInput?.value?.trim();

    if (!orderId) {
        setRoutingStatus("Enter an order ID first.", true);
        return;
    }

    if (button) {
        button.disabled = true;
        button.textContent = "Analyzing...";
    }

    setRoutingStatus("Evaluating warehouse routing options...");

    try {
        const result = await apiRequest("/operations/routing/recommend", {
            method: "POST",
            body: JSON.stringify({
                order_id: orderId
            })
        });

        renderRoutingRecommendations(result);

        setRoutingStatus(
            result.message || "Routing recommendations generated."
        );

    } catch (error) {
        console.error("Routing recommendation failed:", error);
        setRoutingStatus(error.message, true);

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Recommend Route";
        }
    }
}

document.getElementById("recommendRouteButton")
    ?.addEventListener("click", recommendWarehouseRoute);

// ==========================================
// WAREHOUSE GOOGLE SHEETS SYNC
// ==========================================

async function syncWarehouseSheets() {
    const button = document.getElementById("syncWarehouseSheetsButton");
    const status = document.getElementById("warehouseSyncStatus");

    if (button) {
        button.disabled = true;
        button.textContent = "Syncing...";
    }

    if (status) {
        status.textContent = "Synchronizing warehouse information...";
    }

    try {
        const result = await apiRequest(
            "/operations/routing/sync-google-sheets",
            {
                method: "POST"
            }
        );

        if (status) {
            status.textContent = result.message ||
                "Warehouse Google Sheets sync completed.";
        }

        await loadInventory();

    } catch (error) {
        console.error("Warehouse Google Sheets sync failed:", error);

        if (status) {
            status.textContent = `Sync failed: ${error.message}`;
        }

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Sync Warehouse Sheets";
        }
    }
}

document.getElementById("syncWarehouseSheetsButton")
    ?.addEventListener("click", syncWarehouseSheets);

// ==========================================
// GLOBAL BUTTON AND SEARCH EVENTS
// ==========================================

document.getElementById("incidentSearch")
    ?.addEventListener("input", event => {
        const query = event.target.value.trim().toLowerCase();

        const filtered = incidents.filter(incident => {
            return [
                incident.id,
                incident.order,
                incident.type,
                incident.risk,
                incident.summary
            ].some(value =>
                String(value || "").toLowerCase().includes(query)
            );
        });

        const element = document.getElementById("incidentTable");

        if (element) {
            element.innerHTML = filtered.length
                ? filtered.map(incidentRow).join("")
                : `
                    <tr>
                        <td colspan="6">No matching incidents found.</td>
                    </tr>
                `;
        }
    });

document.getElementById("refreshDashboardButton")
    ?.addEventListener("click", async () => {
        const button = document.getElementById("refreshDashboardButton");

        if (button) {
            button.disabled = true;
            button.textContent = "Refreshing...";
        }

        await loadRealIncidents();

        if (button) {
            button.disabled = false;
            button.textContent = "Refresh";
        }
    });

// ==========================================
// DASHBOARD INITIALIZATION
// ==========================================

async function initializeDashboard() {
    console.info("Initializing OpsBridge AI dashboard...");

    setConnectionStatus("Connecting to backend...", false);

    refreshDashboard();

    // Load incidents first to establish backend connectivity.
    await loadRealIncidents();

    // Load supporting data without blocking the dashboard.
    loadDatasetStatus();

    console.info("OpsBridge AI dashboard initialization completed.");
}

document.addEventListener("DOMContentLoaded", initializeDashboard);

// Support pages where this script is loaded after DOMContentLoaded.
if (document.readyState !== "loading") {
    initializeDashboard();
}

// ==========================================
// END OF OPSBRIDGE AI FRONTEND
// ==========================================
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

initializeDashboard();
