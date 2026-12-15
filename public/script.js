const API = {
    history: "/api/history",
    check: "/api/check",
    runWorkflow: "/api/workflows/run",
    dependencies: "/api/dependencies",
    diagnose: "/api/diagnose",
    incidentReport: "/api/incidents/report"
};

const $ = (selector) => document.querySelector(selector);
let latestIncidentReport = null;

const demoUrls = {
    profile: "https://jsonplaceholder.typicode.com/users/1",
    payment: "https://jsonplaceholder.typicode.com/todos/1",
    order: "https://jsonplaceholder.typicode.com/posts/1"
};

function setMonitorExample(url, expectedFields) {
    $("#targetUrl").value = url;
    $("#expectedStatus").value = "200";
    $("#maxResponseTime").value = "";
    $("#expectedFields").value = JSON.stringify(expectedFields);
    $("#monitor").scrollIntoView({ behavior: "smooth" });
}

function showNotice(message) {
    const notice = $("#notice");
    notice.textContent = message;
    notice.hidden = false;
}

function hideNotice() {
    $("#notice").hidden = true;
}

async function requestJSON(url, options = {}) {
    const response = await fetch(url, options);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || `Server returned HTTP ${response.status}`);
    }

    return data;
}

function renderStats(history) {
    const total = history.length;
    const successful = history.filter(item => item.healthy).length;
    const failed = total - successful;

    const responseTimes = history
        .map(item => Number(item.responseTime))
        .filter(Number.isFinite);

    const average = responseTimes.length
        ? Math.round(
            responseTimes.reduce((sum, time) => sum + time, 0)
            / responseTimes.length
        )
        : 0;

    $("#totalChecks").textContent = total;
    $("#successfulChecks").textContent = successful;
    $("#failedChecks").textContent = failed;
    $("#averageResponse").textContent = `${average} ms`;
}

function renderHistory(history) {
    const tbody = $("#historyBody");
    tbody.replaceChildren();

    if (!history.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 6;
        cell.textContent = "No monitoring checks yet.";
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    [...history].reverse().forEach(item => {
        const row = document.createElement("tr");

        const urlCell = document.createElement("td");
        urlCell.className = "url-cell";
        urlCell.textContent = item.url;

        const statusCell = document.createElement("td");
        statusCell.textContent = item.statusCode ?? "—";

        const timeCell = document.createElement("td");
        timeCell.textContent = `${Number(item.responseTime) || 0} ms`;

        const resultCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = `pill ${item.healthy ? "success" : "failure"}`;
        badge.textContent = item.healthy ? "Healthy" : "Failed";
        resultCell.appendChild(badge);

        const detailsCell = document.createElement("td");
        detailsCell.textContent = item.failureReason || item.error || "Passed all checks";

        const dateCell = document.createElement("td");
        const date = new Date(item.checkedAt);
        dateCell.textContent = Number.isNaN(date.getTime())
            ? "Unknown"
            : date.toLocaleString();

        [urlCell, statusCell, timeCell, resultCell, detailsCell, dateCell]
            .forEach(cell => row.appendChild(cell));

        tbody.appendChild(row);
    });
}

async function loadHistory() {
    hideNotice();

    try {
        const data = await requestJSON(API.history);
        const history = Array.isArray(data.history) ? data.history : [];

        renderStats(history);
        renderHistory(history);
    } catch (error) {
        showNotice(`Could not load history: ${error.message}`);
    }
}

async function loadServices() {
    const select = $("#serviceSelect");
    try {
        const data = await requestJSON(API.dependencies);
        const services = Object.keys(data.dependencies || {});
        select.replaceChildren();

        if (!services.length) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "No services configured";
            select.appendChild(opt);
            return;
        }

        services.forEach(name => {
            const opt = document.createElement("option");
            opt.value = name;
            opt.textContent = `${name} (${data.dependencies[name].url})`;
            select.appendChild(opt);
        });
    } catch (error) {
        select.replaceChildren();
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = `Error loading services: ${error.message}`;
        select.appendChild(opt);
    }
}

const passingWorkflow = [
    { name: "1. Verify customer profile", url: demoUrls.profile, expectedStatus: 200, expectedFields: { id: 1 } },
    { name: "2. Validate payment response", url: demoUrls.payment, expectedStatus: 200, expectedFields: { completed: false } },
    { name: "3. Confirm order response", url: demoUrls.order, expectedStatus: 200, expectedFields: { id: 1 } }
];

const failingWorkflow = [
    { name: "1. Verify customer profile (simulated)", url: demoUrls.profile, expectedStatus: 200, expectedFields: { id: 1 } },
    { name: "2. Validate payment response (intentional mismatch)", url: demoUrls.payment, expectedStatus: 200, expectedFields: { completed: true } },
    { name: "3. Confirm order response", url: demoUrls.order, expectedStatus: 200, expectedFields: { id: 1 } }
];

$("#loadHealthyDemo").addEventListener("click", () =>
    setMonitorExample(demoUrls.payment, { completed: false })
);
$("#loadFailureDemo").addEventListener("click", () =>
    setMonitorExample(demoUrls.payment, { completed: true })
);
$("#loadWorkflowSuccess").addEventListener("click", () => {
    $("#workflowName").value = "Simulated Checkout - Passing Run";
    $("#workflowSteps").value = JSON.stringify(passingWorkflow, null, 2);
});
$("#loadWorkflowFailure").addEventListener("click", () => {
    $("#workflowName").value = "Simulated Checkout - Failure Run";
    $("#workflowSteps").value = JSON.stringify(failingWorkflow, null, 2);
});

$("#monitorForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#checkBtn");
    const resultBox = $("#checkResult");
    const url = $("#targetUrl").value.trim();
    const expectedStatusRaw = $("#expectedStatus").value.trim();
    const maxResponseTimeRaw = $("#maxResponseTime").value.trim();
    const expectedFieldsRaw = $("#expectedFields").value.trim();

    let target;
    try {
        target = new URL(url);
        if (!["http:", "https:"].includes(target.protocol)) {
            throw new Error("Only HTTP and HTTPS URLs are supported.");
        }
    } catch {
        resultBox.textContent = "Please enter a valid HTTP or HTTPS URL.";
        resultBox.hidden = false;
        return;
    }

    const payload = { url: target.href };

    if (expectedStatusRaw !== "") {
        payload.expectedStatus = Number(expectedStatusRaw);
    }

    if (maxResponseTimeRaw !== "") {
        payload.maxResponseTimeMs = Number(maxResponseTimeRaw);
    }

    if (expectedFieldsRaw !== "") {
        try {
            payload.expectedFields = JSON.parse(expectedFieldsRaw);
        } catch {
            resultBox.textContent = 'Invalid JSON in Expected Fields. Example: {"completed": true}';
            resultBox.hidden = false;
            return;
        }
    }

    button.disabled = true;
    button.textContent = "Checking...";
    resultBox.textContent = "Sending functional monitoring request...";
    resultBox.hidden = false;

    try {
        const result = await requestJSON(API.check, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const diagnosticText = result.failureReason || result.error || "All validation rules passed";

        resultBox.textContent =
            `Result: ${result.healthy ? "Healthy" : "Failed"} | ` +
            `Response time: ${result.responseTime} | ` +
            `HTTP status: ${result.statusCode ?? "Unavailable"} | ` +
            `Details: ${diagnosticText}`;

        await loadHistory();
    } catch (error) {
        resultBox.textContent = `Monitoring request failed: ${error.message}`;
    } finally {
        button.disabled = false;
        button.textContent = "Check API →";
    }
});

$("#workflowForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#runWorkflowBtn");
    const resultBox = $("#workflowResult");
    const workflowName = $("#workflowName").value.trim();
    const stepsRaw = $("#workflowSteps").value.trim();

    let steps;
    try {
        steps = JSON.parse(stepsRaw);
        if (!Array.isArray(steps) || steps.length === 0) {
            throw new Error("Steps must be a non-empty JSON array.");
        }
    } catch (err) {
        resultBox.textContent = `Invalid Workflow JSON: ${err.message}`;
        resultBox.hidden = false;
        return;
    }

    button.disabled = true;
    button.textContent = "Running Workflow...";
    resultBox.textContent = "Executing sequential API workflow...";
    resultBox.hidden = false;

    try {
        const result = await requestJSON(API.runWorkflow, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: workflowName, steps })
        });

        resultBox.replaceChildren();

        const summary = document.createElement("div");
        summary.className = "fw-bold mb-2";
        summary.textContent = result.healthy
            ? `Workflow Passed (${result.totalSteps} steps in ${result.totalResponseTime} ms)`
            : `Workflow Failed at "${result.failedStep}" — ${result.failureReason}`;
        resultBox.appendChild(summary);

        const list = document.createElement("ul");
        list.className = "mb-0 ps-3";

        result.steps.forEach(step => {
            const item = document.createElement("li");
            const statusLabel = step.status.toUpperCase();
            const detail = step.status === "passed"
                ? `HTTP ${step.statusCode} (${step.responseTime} ms)`
                : (step.failureReason || step.reason);
            item.textContent = `Step ${step.stepNumber} [${statusLabel}] ${step.name}: ${detail}`;
            list.appendChild(item);
        });

        resultBox.appendChild(list);
        showNotice("Workflow run saved. Generate an incident report to include this workflow evidence.");
    } catch (error) {
        resultBox.textContent = `Workflow execution failed: ${error.message}`;
    } finally {
        button.disabled = false;
        button.textContent = "Run Workflow →";
    }
});

$("#diagnosisForm").addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("#diagnoseBtn");
    const resultBox = $("#diagnosisResult");
    const serviceName = $("#serviceSelect").value;

    if (!serviceName) {
        resultBox.textContent = "Please select a service to diagnose.";
        resultBox.hidden = false;
        return;
    }

    button.disabled = true;
    button.textContent = "Analyzing...";
    resultBox.textContent = "Analyzing dependency chain...";
    resultBox.hidden = false;

    try {
        const diag = await requestJSON(
            `${API.diagnose}?service=${encodeURIComponent(serviceName)}`
        );

        resultBox.replaceChildren();

        const summary = document.createElement("div");
        summary.className = "fw-bold mb-1";
        summary.textContent = diag.diagnosisSummary;
        resultBox.appendChild(summary);

        const target = document.createElement("div");
        target.className = "small mb-2";
        target.textContent = `Target service status: ${(diag.targetStatus || "unknown").toUpperCase()}${diag.candidateSource ? ` | Candidate source: ${diag.candidateSource}` : ""}`;
        resultBox.appendChild(target);

        const note = document.createElement("div");
        note.className = "small text-secondary mb-2";
        note.textContent = `Note: ${diag.confidenceNote}`;
        resultBox.appendChild(note);

        if (Array.isArray(diag.dependenciesEvaluated) && diag.dependenciesEvaluated.length > 0) {
            const list = document.createElement("ul");
            list.className = "mb-0 ps-3";

            diag.dependenciesEvaluated.forEach(dep => {
                const item = document.createElement("li");
                const detail = dep.failureReason ? ` — ${dep.failureReason}` : "";
                item.textContent = `Dependency "${dep.service}" [${dep.status.toUpperCase()}] (${dep.url})${detail}`;
                list.appendChild(item);
            });

            resultBox.appendChild(list);
        }
    } catch (error) {
        resultBox.textContent = `Diagnosis failed: ${error.message}`;
    } finally {
        button.disabled = false;
        button.textContent = "Diagnose Service →";
    }
});

$("#generateReportBtn").addEventListener("click", async () => {
    const btn = $("#generateReportBtn");
    const downloadBtn = $("#downloadReportBtn");
    const resultBox = $("#incidentReportResult");

    btn.disabled = true;
    btn.textContent = "Generating...";
    resultBox.textContent = "Compiling evidence-based incident report...";
    resultBox.hidden = false;

    try {
        const report = await requestJSON(API.incidentReport);
        latestIncidentReport = report;
        downloadBtn.disabled = false;

        resultBox.replaceChildren();

        const header = document.createElement("div");
        header.className = "fw-bold mb-2";
        header.textContent = `${report.summary.headline} (Generated: ${new Date(report.generatedAt).toLocaleString()})`;
        resultBox.appendChild(header);

        const incidents = [
            ...report.workflowIncidents.slice(0, 2),
            ...report.endpointIncidents.slice(0, 3)
        ];

        if (!incidents.length) {
            const clearNote = document.createElement("p");
            clearNote.className = "mb-0";
            clearNote.textContent = "All monitored endpoints and workflows are currently healthy.";
            resultBox.appendChild(clearNote);
            return;
        }

        incidents.forEach(inc => {
            const card = document.createElement("div");
            card.className = "border border-secondary rounded p-2 mb-2";

            const title = document.createElement("div");
            title.className = "fw-semibold";
            title.textContent = inc.type === "Multi-Step Workflow Failure"
                ? `[${inc.incidentId}] Workflow "${inc.workflowName}" failed at "${inc.failedStep}"`
                : `[${inc.incidentId}] ${inc.target} — ${inc.failureReason}`;
            card.appendChild(title);

            const meta = document.createElement("div");
            meta.className = "small text-secondary mb-1";
            meta.textContent = inc.type === "Multi-Step Workflow Failure"
                ? `Reason: ${inc.failureReason} | Duration: ${inc.totalResponseTime}`
                : `Latency: ${inc.latencyComparison} | Affected Services: ${inc.affectedServices.join(", ") || "None mapped"}`;
            card.appendChild(meta);

            const recTitle = document.createElement("div");
            recTitle.className = "small fw-semibold";
            recTitle.textContent = "Recommended Diagnostic Steps:";
            card.appendChild(recTitle);

            const ul = document.createElement("ul");
            ul.className = "small mb-0 ps-3";
            inc.recommendedSteps.forEach(step => {
                const li = document.createElement("li");
                li.textContent = step;
                ul.appendChild(li);
            });
            card.appendChild(ul);

            resultBox.appendChild(card);
        });
    } catch (error) {
        resultBox.textContent = `Could not generate report: ${error.message}`;
    } finally {
        btn.disabled = false;
        btn.textContent = "Generate Report";
    }
});

$("#downloadReportBtn").addEventListener("click", () => {
    if (!latestIncidentReport) return;
    const blob = new Blob([JSON.stringify(latestIncidentReport, null, 2)], {
        type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pulsecheck-incident-report-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
});

$("#refreshBtn").addEventListener("click", () => {
    loadHistory();
    loadServices();
});
$("#historyBtn").addEventListener("click", loadHistory);

loadHistory();
loadServices();