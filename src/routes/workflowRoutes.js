const { executeWorkflow, fetchWorkflowHistory } = require("../controllers/workflowController");

async function handleWorkflowRoutes(req, res) {
    const parsedUrl = new URL(req.url, "http://localhost:3000");

    if (req.method === "POST" && parsedUrl.pathname === "/api/workflows/run") {
        await executeWorkflow(req, res);
        return true;
    }

    if (req.method === "GET" && parsedUrl.pathname === "/api/workflows/history") {
        fetchWorkflowHistory(req, res);
        return true;
    }

    return false;
}

module.exports = { handleWorkflowRoutes };