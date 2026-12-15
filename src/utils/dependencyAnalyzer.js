/**
 * Finds the most recent monitoring check matching a given URL or service identifier.
 */
function findLatestCheck(targetUrl, history = []) {
    for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].url === targetUrl) {
            return history[i];
        }
    }
    return null;
}

/**
 * Recursively collects all downstream dependencies for a given service name
 * while preventing infinite cycles.
 */
function collectDependencyChain(serviceName, dependencyMap, visited = new Set()) {
    if (visited.has(serviceName)) {
        return [];
    }
    visited.add(serviceName);

    const serviceConfig = dependencyMap[serviceName];
    if (!serviceConfig || !Array.isArray(serviceConfig.dependsOn)) {
        return [];
    }

    const chain = [];
    for (const depName of serviceConfig.dependsOn) {
        chain.push(depName);
        const nested = collectDependencyChain(depName, dependencyMap, visited);
        chain.push(...nested);
    }
    return chain;
}

/**
 * Analyzes a target service and its dependency chain against recorded monitoring history
 * to identify candidate failure sources.
 *
 * @param {string} targetService - Name of the service in dependencyMap
 * @param {Object} dependencyMap - Map of serviceName -> { url, dependsOn: [] }
 * @param {Array<Object>} history - Recorded checks from data/history.json
 * @returns {Object} Structured dependency diagnosis
 */
function diagnoseService(targetService, dependencyMap = {}, history = []) {
    const targetConfig = dependencyMap[targetService];

    if (!targetConfig) {
        return {
            found: false,
            error: `Service "${targetService}" is not registered in the dependency map`
        };
    }

    const targetCheck = findLatestCheck(targetConfig.url, history);
    const downstreamNames = collectDependencyChain(targetService, dependencyMap);

    const dependencyStatuses = downstreamNames.map(depName => {
        const depConfig = dependencyMap[depName] || {};
        const latest = depConfig.url ? findLatestCheck(depConfig.url, history) : null;

        return {
            service: depName,
            url: depConfig.url || "Not configured",
            status: latest ? (latest.healthy ? "healthy" : "failing") : "unknown",
            statusCode: latest?.statusCode ?? null,
            responseTime: latest?.responseTime ?? null,
            failureReason: latest ? (latest.failureReason || latest.error || null) : "No monitoring data recorded yet",
            checkedAt: latest?.checkedAt ?? null
        };
    });

    const failingDependencies = dependencyStatuses.filter(d => d.status === "failing");
    const targetIsFailing = targetCheck ? !targetCheck.healthy : false;

    let candidateSource = null;
    let confidenceNote = "";
    let diagnosisSummary = "";

    if (!targetIsFailing && failingDependencies.length === 0) {
        diagnosisSummary = `${targetService} and all monitored dependencies appear healthy.`;
        confidenceNote = "No active failure detected in recent checks.";
    } else if (failingDependencies.length > 0) {
        // The deepest failing dependency in the ordered chain is the primary candidate
        const deepestFailure = failingDependencies[failingDependencies.length - 1];
        candidateSource = deepestFailure.service;
        diagnosisSummary = `Downstream dependency failure detected. Candidate source: "${deepestFailure.service}" (${deepestFailure.failureReason}).`;
        confidenceNote = "Correlation across the dependency chain points to this upstream/downstream component, though internal logs should confirm root cause.";
    } else {
        // Target is failing, but every known downstream dependency is healthy or unknown
        candidateSource = targetService;
        const reason = targetCheck?.failureReason || targetCheck?.error || "Unknown failure";
        diagnosisSummary = `All configured dependencies are healthy or unconfirmed. Failure appears localized to "${targetService}" (${reason}).`;
        confidenceNote = "Because downstream services are not reporting failures, investigate this service's own logic, payload contract, or network route.";
    }

    return {
        found: true,
        targetService,
        targetUrl: targetConfig.url,
        targetStatus: targetCheck ? (targetCheck.healthy ? "healthy" : "failing") : "unknown",
        targetFailureReason: targetCheck ? (targetCheck.failureReason || targetCheck.error || null) : null,
        candidateSource,
        diagnosisSummary,
        confidenceNote,
        dependenciesEvaluated: dependencyStatuses,
        analyzedAt: new Date().toISOString()
    };
}

module.exports = { diagnoseService };