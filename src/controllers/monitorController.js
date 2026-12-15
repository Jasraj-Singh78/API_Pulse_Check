const { saveResult } = require("../utils/fileManager");
const monitorEvents = require("../utils/eventManager");
const { validateApiResponse } = require("../utils/validator");

// Helper: Read JSON body from a POST request using Node.js request streams
function readRequestBody(req) {
    return new Promise((resolve, reject) => {
        let rawData = "";

        req.on("data", chunk => {
            rawData += chunk.toString();
        });

        req.on("end", () => {
            if (!rawData) {
                resolve({});
                return;
            }
            try {
                resolve(JSON.parse(rawData));
            } catch {
                reject(new Error("Invalid JSON request body"));
            }
        });

        req.on("error", err => reject(err));
    });
}

async function checkMonitor(req, res) {
    // 1. Extract URL and validation rules from either POST body or GET query params
    let targetUrl;
    let rules = {};

    try {
        if (req.method === "POST") {
            const body = await readRequestBody(req);
            targetUrl = body.url;
            rules = {
                expectedStatus: body.expectedStatus,
                maxResponseTimeMs: body.maxResponseTimeMs,
                expectedFields: body.expectedFields
            };
        } else {
            const parsedUrl = new URL(req.url, "http://localhost:3000");
            targetUrl = parsedUrl.searchParams.get("url");

            if (parsedUrl.searchParams.has("expectedStatus")) {
                rules.expectedStatus = Number(parsedUrl.searchParams.get("expectedStatus"));
            }
            if (parsedUrl.searchParams.has("maxResponseTimeMs")) {
                rules.maxResponseTimeMs = Number(parsedUrl.searchParams.get("maxResponseTimeMs"));
            }
        }
    } catch (error) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: error.message }));
        return;
    }

    // 2. Check whether a URL was provided
    if (!targetUrl) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            error: "Please provide a URL to check"
        }));
        return;
    }

    // 3. Validate the URL
    let target;
    try {
        target = new URL(targetUrl);

        if (!["http:", "https:"].includes(target.protocol)) {
            throw new Error("Invalid protocol");
        }
    } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            error: "Please provide a valid HTTP or HTTPS URL"
        }));
        return;
    }

    // 4. Start measuring the response time
    const startTime = Date.now();

    try {
        // 5. Send a request to the target URL
        const response = await fetch(target, {
            signal: AbortSignal.timeout(5000)
        });

        // Read response body text and calculate elapsed time
        const rawBody = await response.text();
        const elapsedMs = Date.now() - startTime;

        // 6. Run functional validation against the response
        const validation = validateApiResponse(
            {
                statusCode: response.status,
                responseTime: elapsedMs,
                rawBody
            },
            rules
        );

        // 7. Create a record of the result
        const result = {
            url: target.href,
            statusCode: response.status,
            responseTime: elapsedMs,
            healthy: validation.healthy,
            failureReason: validation.failureReason,
            checkedAt: new Date().toISOString()
        };

        // 8. Save the result to history.json
        saveResult(result);

        // 9. Emit the appropriate monitoring event
        if (result.healthy) {
            monitorEvents.emit("checkSuccess", result);
        } else {
            monitorEvents.emit("checkFailure", result);
        }

        // 10. Send the result to the user
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            ...result,
            responseTime: `${result.responseTime} ms`
        }));

    } catch (error) {
        // 11. Record a network/timeout failure
        const failureMessage = error.name === "TimeoutError"
            ? "Request timed out"
            : "Unable to reach the target";

        const result = {
            url: target.href,
            responseTime: Date.now() - startTime,
            healthy: false,
            error: failureMessage,
            failureReason: failureMessage,
            checkedAt: new Date().toISOString()
        };

        saveResult(result);
        monitorEvents.emit("checkFailure", result);

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
            ...result,
            responseTime: `${result.responseTime} ms`
        }));
    }
}

module.exports = { checkMonitor };