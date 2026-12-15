const EventEmitter = require("events");

const monitorEvents = new EventEmitter();

monitorEvents.on("checkSuccess", (result) => {
    console.log("MONITORING SUCCESS");
    console.log("URL:", result.url);
    console.log("Response Time:", result.responseTime);
});

monitorEvents.on("checkFailure", (result) => {
    console.log("MONITORING FAILURE");
    console.log("URL:", result.url);
    console.log("Reason:", result.error || "HTTP error");
});

module.exports = monitorEvents;