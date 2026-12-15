const { runWorkflow } = require("../utils/workflowRunner");
const { saveWorkflowResult, getWorkflowHistory } = require("../utils/fileManager");
const monitorEvents = require("../utils/eventManager");

function readRequestBody(req) {
    return new Promise((resolve, reject) => {
        let rawData = "";

        req.on("data", chunk => {
            rawData += chunk.toString();
        });

        req.on("end", () => {
            if (!rawData) {
                resolve({});
                return;
            }
            try {
                resolve(JSON.parse(rawData));
            } catch {
                reject(new Error("Invalid JSON request body"));
            }
        });

        req.on("error", err => reject(err));
    });
}

async function executeWorkflow(req, res) {
    let payload;

    try {
        payload = await readRequestBody(req);
    } catch (error) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: error.message }));
        return;
    }

    if (!payload.steps || !Array.isArray(payload.steps) || payload.steps.length === 0) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            error: "Workflow must include a non-empty 'steps' array"
        }));
        return;
    }

    const result = await runWorkflow(payload);

    // Persist workflow execution to data/workflows.json
    saveWorkflowResult(result);

    // Emit existing EventEmitter events for terminal logging
    const eventSummary = {
        url: `Workflow: ${result.workflowName}`,
        statusCode: result.healthy ? 200 : "STEP_FAILED",
        responseTime: result.totalResponseTime,
        healthy: result.healthy,
        failureReason: result.failureReason
    };

    if (result.healthy) {
        monitorEvents.emit("checkSuccess", eventSummary);
    } else {
        monitorEvents.emit("checkFailure", eventSummary);
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result));
}

function fetchWorkflowHistory(req, res) {
    const workflows = getWorkflowHistory();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ workflows }));
}

module.exports = {
    executeWorkflow,
    fetchWorkflowHistory
};