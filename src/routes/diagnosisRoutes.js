const {
    listDependencies,
    registerDependency,
    runDiagnosis,
    getIncidentReport
} = require("../controllers/diagnosisController");

async function handleDiagnosisRoutes(req, res) {
    const parsedUrl = new URL(req.url, "http://localhost:3000");

    if (req.method === "GET" && parsedUrl.pathname === "/api/dependencies") {
        listDependencies(req, res);
        return true;
    }

    if (req.method === "POST" && parsedUrl.pathname === "/api/dependencies") {
        await registerDependency(req, res);
        return true;
    }

    if (req.method === "GET" && parsedUrl.pathname === "/api/diagnose") {
        runDiagnosis(req, res);
        return true;
    }

    if (req.method === "GET" && parsedUrl.pathname === "/api/incidents/report") {
        getIncidentReport(req, res);
        return true;
    }

    return false;
}

module.exports = { handleDiagnosisRoutes };