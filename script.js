### Part 2 of 6

```javascript
### Part 3 of 6

```javascript
### Part 4 of 6

```javascript
### Part 5 of 6

```javascript
### Part 6 of 6 — Final part

```javascript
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
