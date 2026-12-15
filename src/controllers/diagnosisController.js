const {
    getHistory,
    getWorkflowHistory,
    getDependencies,
    saveDependency
} = require("../utils/fileManager");
const { diagnoseService } = require("../utils/dependencyAnalyzer");
const { generateIncidentReport } = require("../utils/incidentReporter");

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

function listDependencies(req, res) {
    const dependencies = getDependencies();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ dependencies }));
}

async function registerDependency(req, res) {
    let payload;
    try {
        payload = await readRequestBody(req);
    } catch (error) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: error.message }));
        return;
    }

    if (!payload.serviceName || !payload.url) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            error: "Both 'serviceName' and 'url' are required"
        }));
        return;
    }

    const updatedMap = saveDependency(payload.serviceName.trim(), {
        url: payload.url.trim(),
        dependsOn: payload.dependsOn || []
    });

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
        message: `Service "${payload.serviceName}" saved`,
        dependencies: updatedMap
    }));
}

function runDiagnosis(req, res) {
    const parsedUrl = new URL(req.url, "http://localhost:3000");
    const serviceName = parsedUrl.searchParams.get("service");

    if (!serviceName) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            error: "Please provide a 'service' query parameter"
        }));
        return;
    }

    const dependencyMap = getDependencies();
    const history = getHistory();
    const diagnosis = diagnoseService(serviceName, dependencyMap, history);

    if (!diagnosis.found) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: diagnosis.error }));
        return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(diagnosis));
}

function getIncidentReport(req, res) {
    const history = getHistory();
    const workflows = getWorkflowHistory();
    const dependencyMap = getDependencies();

    const report = generateIncidentReport(history, workflows, dependencyMap);

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(report));
}

module.exports = {
    listDependencies,
    registerDependency,
    runDiagnosis,
    getIncidentReport
};