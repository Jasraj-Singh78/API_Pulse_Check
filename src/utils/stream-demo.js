const fs = require("fs");
const path = require("path");

const historyFile = path.join(
    __dirname,
    "../../data/history.json"
);

const outputFile = path.join(
    __dirname,
    "../../data/history-export.json"
);

const readStream = fs.createReadStream(historyFile);
const writeStream = fs.createWriteStream(outputFile);

readStream.pipe(writeStream);

writeStream.on("finish", () => {
    console.log("Monitoring history exported successfully!");
});

readStream.on("error", (error) => {
    console.error("Error reading history:", error.message);
});

writeStream.on("error", (error) => {
    console.error("Error writing export:", error.message);
});