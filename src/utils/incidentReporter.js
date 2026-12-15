const { diagnoseService } = require("./dependencyAnalyzer");

/**
 * Computes average latency for a specific URL across healthy historical checks.
 */
function getBaselineLatency(targetUrl, history = []) {
    const healthySamples = history.filter(
        item => item.url === targetUrl && item.healthy && Number.isFinite(Number(item.responseTime))
    );

    if (healthySamples.length === 0) {
        return null;
    }

    const total = healthySamples.reduce((sum, item) => sum + Number(item.responseTime), 0);
    return Math.round(total / healthySamples.length);
}

/**
 * Maps a failure reason to deterministic, rule-based diagnostic recommendations.
 */
function getRecommendedActions(failureReason = "", statusCode = null) {
    const reason = failureReason.toLowerCase();

    if (reason.includes("timed out")) {
        return [
            "Check upstream/downstream service load, thread pool saturation, or slow database queries.",
            "Verify network routing, firewall rules, and DNS resolution latency to the target host.",
            "Compare current response times against baseline SLA thresholds."
        ];
    }

    if (reason.includes("unable to reach")) {
        return [
            "Verify that the target service process is running and listening on the expected port.",
            "Inspect DNS records, TLS certificates, and reverse-proxy/load-balancer health.",
            "Test connectivity directly from the host server using curl or ping."
        ];
    }

    if (reason.includes("field mismatch") || reason.includes("missing expected field") || reason.includes("invalid json")) {
        return [
            "Inspect the raw response payload for business-logic error flags or schema changes.",
            "Verify whether a recent API deployment altered response field names or data types.",
            "Check authentication tokens, request parameters, or downstream data state."
        ];
    }

    if (reason.includes("latency exceeded")) {
        return [
            "Profile slow endpoints and inspect recent spikes in request volume or payload size.",
            "Check database index performance and external API call latencies."
        ];
    }

    if (statusCode >= 500 || reason.includes("500") || reason.includes("502") || reason.includes("503")) {
        return [
            "Inspect application server exception logs and stack traces around the failure timestamp.",
            "Check downstream service availability and connection pool limits."
        ];
    }

    if (statusCode === 401 || statusCode === 403 || statusCode === 404) {
        return [
            "Verify endpoint URL path, HTTP method, and API versioning.",
            "Confirm API keys, bearer tokens, or access permissions have not expired."
        ];
    }

    return [
        "Review recent monitoring history and raw response payloads for anomalies.",
        "Verify configuration rules (expected status, timeout limit, and expected JSON fields)."
    ];
}

/**
 * Generates a structured, evidence-based incident report from recorded checks,
 * workflow executions, and service dependency mappings.
 */
function generateIncidentReport(history = [], workflows = [], dependencyMap = {}) {
    const failedChecks = history.filter(item => !item.healthy);
    const failedWorkflows = workflows.filter(wf => !wf.healthy);

    // Reverse lookup: URL -> registered service name(s)
    const urlToServices = {};
    for (const [serviceName, config] of Object.entries(dependencyMap)) {
        if (config.url) {
            if (!urlToServices[config.url]) {
                urlToServices[config.url] = [];
            }
            urlToServices[config.url].push(serviceName);
        }
    }

    // Build structured endpoint incident entries (most recent 10 failures)
    const endpointIncidents = failedChecks.slice(-10).reverse().map((failure, index) => {
        const reason = failure.failureReason || failure.error || "Unknown error";
        const baselineMs = getBaselineLatency(failure.url, history);
        const currentMs = Number(failure.responseTime) || 0;

        let latencyComparison = "No healthy baseline recorded yet";
        if (baselineMs !== null) {
            const diff = currentMs - baselineMs;
            const sign = diff >= 0 ? "+" : "";
            latencyComparison = `${currentMs} ms vs ${baselineMs} ms baseline (${sign}${diff} ms)`;
        }

        // Check if this URL belongs to any registered service in the dependency graph
        const matchedServices = urlToServices[failure.url] || [];
        const dependencyInsights = matchedServices.map(svcName => {
            const diag = diagnoseService(svcName, dependencyMap, history);
            return {
                service: svcName,
                candidateSource: diag.candidateSource,
                summary: diag.diagnosisSummary
            };
        });

        return {
            incidentId: `INC-API-${failedChecks.length - index}`,
            type: "Endpoint Check Failure",
            target: failure.url,
            occurredAt: failure.checkedAt,
            statusCode: failure.statusCode ?? "Unavailable",
            failureReason: reason,
            latencyComparison,
            affectedServices: matchedServices,
            dependencyInsights,
            recommendedSteps: getRecommendedActions(reason, failure.statusCode)
        };
    });

    // Build structured workflow incident entries (most recent 5 workflow failures)
    const workflowIncidents = failedWorkflows.slice(-5).reverse().map((wf, index) => {
        const failedStepObj = (wf.steps || []).find(s => s.status === "failed");
        const reason = wf.failureReason || "Workflow step failed";

        return {
            incidentId: `INC-WF-${failedWorkflows.length - index}`,
            type: "Multi-Step Workflow Failure",
            workflowName: wf.workflowName,
            occurredAt: wf.checkedAt,
            failedStep: wf.failedStep,
            failureReason: reason,
            totalResponseTime: `${wf.totalResponseTime} ms`,
            evidenceSnippet: failedStepObj?.responseSnippet || null,
            recommendedSteps: getRecommendedActions(reason, failedStepObj?.statusCode ?? null)
        };
    });

    const totalIncidents = endpointIncidents.length + workflowIncidents.length;

    return {
        generatedAt: new Date().toISOString(),
        summary: {
            status: totalIncidents === 0 ? "ALL_CLEAR" : "INCIDENTS_DETECTED",
            totalEndpointFailures: failedChecks.length,
            totalWorkflowFailures: failedWorkflows.length,
            headline: totalIncidents === 0
                ? "No failed checks or workflow incidents recorded."
                : `Detected ${failedChecks.length} endpoint failure(s) and ${failedWorkflows.length} workflow failure(s).`
        },
        endpointIncidents,
        workflowIncidents
    };
}

module.exports = { generateIncidentReport };