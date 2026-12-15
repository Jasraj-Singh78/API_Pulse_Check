const { sendJSON } = require("../utils/response");

function getHealth(req, res) {
    sendJSON(res, 200, {
        status: "OK",
        message: "PulseCheck server is running"
    });
}

module.exports = { getHealth };