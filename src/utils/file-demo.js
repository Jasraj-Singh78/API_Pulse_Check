const path = require("path");
const { saveResult } = require("./fileManager");

const result = {
    url: "https://example.com/",
    statusCode: 200,
    responseTime: 250,
    healthy: true,
    checkedAt: new Date().toISOString()
};

console.log("File name:", path.basename(__filename));
console.log("File extension:", path.extname(__filename));

saveResult(result);