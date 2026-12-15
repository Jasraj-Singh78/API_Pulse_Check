console.log("Current directory:", __dirname);

console.log("Current file:", __filename);

console.log("Node.js version:", process.version);

console.log("Operating system:", process.platform);

console.log("Environment:", process.env.NODE_ENV || "development");

setTimeout(() => {
    console.log("Timeout executed!");
}, 2000);