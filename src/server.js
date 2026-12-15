const http = require("http");
const fs = require("fs");
const path = require("path");
const { handleWorkflowRoutes } = require("./routes/workflowRoutes");
const { handleHistoryRoutes } = require("./routes/historyRoutes");
const { handleHealthRoutes } = require("./routes/healthRoutes");
const { handleMonitorRoutes } = require("./routes/monitorRoutes");
const { handleDiagnosisRoutes } = require("./routes/diagnosisRoutes");


const server = http.createServer(async (req, res) => {
    try {
        // Serve the frontend
        if (req.method === "GET" && req.url === "/") {
            const htmlPath = path.join(__dirname, "../public/index.html");

            if (!fs.existsSync(htmlPath)) {
                res.writeHead(500, {
                    "Content-Type": "text/plain"
                });
                res.end("Dashboard file not found");
                return;
            }

            res.writeHead(200, {
                "Content-Type": "text/html; charset=utf-8"
            });

            res.end(fs.readFileSync(htmlPath, "utf8"));
            return;
        }
        // Serve frontend CSS and JavaScript
if (
    req.method === "GET" &&
    ["/style.css", "/script.js"].includes(req.url)
) {
    const fileName = req.url.slice(1);
    const filePath = path.join(__dirname, "../public", fileName);

    const contentType = fileName.endsWith(".css")
        ? "text/css"
        : "application/javascript";

    res.writeHead(200, { "Content-Type": contentType });
    res.end(fs.readFileSync(filePath));
    return;
}

        // About endpoint
        if (req.method === "GET" && req.url === "/about") {
            res.writeHead(200, {
                "Content-Type": "text/plain"
            });
            res.end("PulseCheck - API Reliability and Monitoring Platform");
            return;
        }

        // Health endpoint
        if (await handleHealthRoutes(req, res)) return;

        // Monitoring endpoint
        if (await handleMonitorRoutes(req, res)) return;

        // History endpoint
        if (handleHistoryRoutes(req, res)) return;


        // Workflow endpoints
        if (await handleWorkflowRoutes(req, res)) return;

        // Dependency & Diagnosis endpoints
        if (await handleDiagnosisRoutes(req, res)) return;

        // Unknown route
        res.writeHead(404, {
            "Content-Type": "application/json"
        });
        res.end(JSON.stringify({
            error: "Route not found"
        }));

    } catch (error) {
        console.error("Server error:", error);

        if (!res.headersSent) {
            res.writeHead(500, {
                "Content-Type": "application/json"
            });
        }

        if (!res.writableEnded) {
            res.end(JSON.stringify({
                error: "Internal server error"
            }));
        }
    }
});

module.exports = server;

