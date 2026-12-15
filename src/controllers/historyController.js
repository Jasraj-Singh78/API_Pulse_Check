const fs = require("fs");
const path = require("path");

function getHistory(req, res) {
    const historyFile = path.join(__dirname, "../../data/history.json");

    try {
        let history = [];

        if (fs.existsSync(historyFile)) {
            const data = fs.readFileSync(historyFile, "utf8");
            history = JSON.parse(data);
        }

        res.writeHead(200, {
            "Content-Type": "application/json"
        });

        res.end(JSON.stringify({
            total: history.length,
            history: history
        }, null, 2));

    } catch (error) {
        console.error("Failed to read history:", error.message);

        res.writeHead(500, {
            "Content-Type": "application/json"
        });

        res.end(JSON.stringify({
            error: "Unable to retrieve monitoring history"
        }));
    }
}

module.exports = { getHistory };