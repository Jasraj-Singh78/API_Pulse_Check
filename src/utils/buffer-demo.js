const fs = require("fs");
const path = require("path");

// Create a Buffer from text
const message = "PulseCheck API Monitoring";
const buffer = Buffer.from(message, "utf8");

console.log("Original message:", message);
console.log("Buffer data:", buffer);
console.log("Buffer length:", buffer.length);
console.log("Converted back to text:", buffer.toString("utf8"));

// Read the monitoring history as a Buffer
const historyFile = path.join(__dirname, "../../data/history.json");

fs.readFile(historyFile, (error, data) => {
    if (error) {
        console.error("Error reading history:", error.message);
        return;
    }

    console.log("History file size:", data.length, "bytes");
    console.log("History begins with:", data.toString("utf8").slice(0, 100));
});