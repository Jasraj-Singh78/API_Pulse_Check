const { checkMonitor } = require("../controllers/monitorController");

async function handleMonitorRoutes(req, res) {
    const parsedUrl = new URL(req.url, "http://localhost:3000");

    if (parsedUrl.pathname === "/api/check" && (req.method === "GET" || req.method === "POST")) {
        await checkMonitor(req, res);
        return true;
    }

    return false;
}

module.exports = { handleMonitorRoutes };