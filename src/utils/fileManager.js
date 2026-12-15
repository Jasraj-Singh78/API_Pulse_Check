const fs = require("fs");
const path = require("path");

const dataDirectory = path.join(__dirname, "../../data");
const historyFile = path.join(dataDirectory, "history.json");
const workflowsFile = path.join(dataDirectory, "workflows.json");
const dependenciesFile = path.join(dataDirectory, "dependencies.json");

const DEFAULT_DEPENDENCIES = {
    "Checkout Service": {
        url: "https://jsonplaceholder.typicode.com/posts/1",
        dependsOn: ["Order Service"]
    },
    "Order Service": {
        url: "https://jsonplaceholder.typicode.com/todos/1",
        dependsOn: ["Payment Service"]
    },
    "Payment Service": {
        url: "https://jsonplaceholder.typicode.com/users/1",
        dependsOn: []
    }
};

function ensureDataDirectory() {
    if (!fs.existsSync(dataDirectory)) {
        fs.mkdirSync(dataDirectory, { recursive: true });
    }
}

function readJsonArray(filePath) {
    if (!fs.existsSync(filePath)) {
        return [];
    }
    const content = fs.readFileSync(filePath, "utf8");
    return content ? JSON.parse(content) : [];
}

function saveResult(result) {
    try {
        ensureDataDirectory();
        const history = readJsonArray(historyFile);
        history.push(result);
        fs.writeFileSync(historyFile, JSON.stringify(history, null, 2));
        console.log("Monitoring result saved.");
    } catch (error) {
        console.error("Could not save monitoring result:", error.message);
    }
}

function getHistory() {
    try {
        return readJsonArray(historyFile);
    } catch (error) {
        console.error("Could not read history:", error.message);
        return [];
    }
}

function saveWorkflowResult(workflowResult) {
    try {
        ensureDataDirectory();
        const workflows = readJsonArray(workflowsFile);
        workflows.push(workflowResult);
        fs.writeFileSync(workflowsFile, JSON.stringify(workflows, null, 2));
        console.log("Workflow result saved.");
    } catch (error) {
        console.error("Could not save workflow result:", error.message);
    }
}

function getWorkflowHistory() {
    try {
        return readJsonArray(workflowsFile);
    } catch (error) {
        console.error("Could not read workflow history:", error.message);
        return [];
    }
}

function getDependencies() {
    try {
        ensureDataDirectory();
        if (!fs.existsSync(dependenciesFile)) {
            fs.writeFileSync(dependenciesFile, JSON.stringify(DEFAULT_DEPENDENCIES, null, 2));
            return { ...DEFAULT_DEPENDENCIES };
        }
        const content = fs.readFileSync(dependenciesFile, "utf8");
        return content ? JSON.parse(content) : {};
    } catch (error) {
        console.error("Could not read dependencies:", error.message);
        return {};
    }
}

function saveDependency(serviceName, config) {
    try {
        ensureDataDirectory();
        const current = getDependencies();
        current[serviceName] = {
            url: config.url,
            dependsOn: Array.isArray(config.dependsOn) ? config.dependsOn : []
        };
        fs.writeFileSync(dependenciesFile, JSON.stringify(current, null, 2));
        console.log(`Dependency updated for ${serviceName}.`);
        return current;
    } catch (error) {
        console.error("Could not save dependency:", error.message);
        throw error;
    }
}

module.exports = {
    saveResult,
    getHistory,
    saveWorkflowResult,
    getWorkflowHistory,
    getDependencies,
    saveDependency
};