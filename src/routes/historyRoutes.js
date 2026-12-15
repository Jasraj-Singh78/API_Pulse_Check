const { getHistory } = require("../controllers/historyController");

function handleHistoryRoutes(req, res) {
    if (req.method === "GET" && req.url === "/api/history") {
        getHistory(req, res);
        return true;
    }

    return false;
}

module.exports = { handleHistoryRoutes };