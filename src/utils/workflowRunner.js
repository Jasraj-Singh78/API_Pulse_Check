const { validateApiResponse } = require("./validator");

/**
 * Executes an ordered list of API workflow steps sequentially.
 * Stops at the first failing step and preserves diagnostic evidence.
 *
 * @param {Object} workflow - { name: string, steps: Array<Object> }
 * @returns {Promise<Object>} Structured workflow execution result
 */
async function runWorkflow(workflow) {
    const workflowName = workflow.name || "Unnamed Workflow";
    const steps = Array.isArray(workflow.steps) ? workflow.steps : [];

    const stepResults = [];
    let workflowHealthy = true;
    let failedStep = null;
    let failureReason = null;
    const workflowStartTime = Date.now();

    for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const stepNumber = i + 1;
        const stepName = step.name || `Step ${stepNumber}`;

        // If an earlier step already failed, mark remaining dependent steps as skipped
        if (!workflowHealthy) {
            stepResults.push({
                stepNumber,
                name: stepName,
                url: step.url,
                status: "skipped",
                healthy: false,
                reason: `Skipped due to failure in "${failedStep}"`
            });
            continue;
        }

        // Validate step URL before making request
        let target;
        try {
            target = new URL(step.url);
            if (!["http:", "https:"].includes(target.protocol)) {
                throw new Error("Invalid protocol");
            }
        } catch {
            workflowHealthy = false;
            failedStep = stepName;
            failureReason = `Invalid URL in step "${stepName}": ${step.url}`;

            stepResults.push({
                stepNumber,
                name: stepName,
                url: step.url,
                status: "failed",
                healthy: false,
                failureReason
            });
            continue;
        }

        const method = (step.method || "GET").toUpperCase();
        const fetchOptions = {
            method,
            signal: AbortSignal.timeout(5000),
            headers: {}
        };

        if (step.body !== undefined && method !== "GET" && method !== "HEAD") {
            fetchOptions.headers["Content-Type"] = "application/json";
            fetchOptions.body = typeof step.body === "string"
                ? step.body
                : JSON.stringify(step.body);
        }

        const stepStartTime = Date.now();

        try {
            const response = await fetch(target, fetchOptions);
            const rawBody = await response.text();
            const elapsedMs = Date.now() - stepStartTime;

            // Reuse Phase 1 functional validator
            const validation = validateApiResponse(
                {
                    statusCode: response.status,
                    responseTime: elapsedMs,
                    rawBody
                },
                {
                    expectedStatus: step.expectedStatus,
                    maxResponseTimeMs: step.maxResponseTimeMs,
                    expectedFields: step.expectedFields
                }
            );

            // Preserve a safe snippet of the response body for incident evidence
            const responseSnippet = rawBody.length > 200
                ? `${rawBody.slice(0, 200)}...`
                : rawBody;

            if (!validation.healthy) {
                workflowHealthy = false;
                failedStep = stepName;
                failureReason = `[${stepName}] ${validation.failureReason}`;

                stepResults.push({
                    stepNumber,
                    name: stepName,
                    url: target.href,
                    method,
                    status: "failed",
                    statusCode: response.status,
                    responseTime: elapsedMs,
                    healthy: false,
                    failureReason: validation.failureReason,
                    responseSnippet
                });
            } else {
                stepResults.push({
                    stepNumber,
                    name: stepName,
                    url: target.href,
                    method,
                    status: "passed",
                    statusCode: response.status,
                    responseTime: elapsedMs,
                    healthy: true,
                    failureReason: null
                });
            }
        } catch (error) {
            const elapsedMs = Date.now() - stepStartTime;
            const networkError = error.name === "TimeoutError"
                ? "Request timed out"
                : "Unable to reach the target";

            workflowHealthy = false;
            failedStep = stepName;
            failureReason = `[${stepName}] ${networkError}`;

            stepResults.push({
                stepNumber,
                name: stepName,
                url: target.href,
                method,
                status: "failed",
                statusCode: null,
                responseTime: elapsedMs,
                healthy: false,
                failureReason: networkError
            });
        }
    }

    return {
        workflowName,
        healthy: workflowHealthy,
        totalSteps: steps.length,
        failedStep,
        failureReason,
        totalResponseTime: Date.now() - workflowStartTime,
        steps: stepResults,
        checkedAt: new Date().toISOString()
    };
}

module.exports = { runWorkflow };