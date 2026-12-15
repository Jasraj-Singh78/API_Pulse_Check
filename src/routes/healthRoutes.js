const { getHealth } = require("../controllers/healthController");

function handleHealthRoutes(req, res) {
    if (req.url === "/health" && req.method === "GET") {
        getHealth(req, res);
        return true;
    }

    return false;
}

module.exports = { handleHealthRoutes };