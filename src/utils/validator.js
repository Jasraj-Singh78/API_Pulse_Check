/**
 * Evaluates an HTTP response against functional and performance expectations.
 *
 * @param {Object} actual - The actual response data ({ statusCode, responseTime, rawBody })
 * @param {Object} rules - Optional validation rules ({ expectedStatus, maxResponseTimeMs, expectedFields })
 * @returns {{ healthy: boolean, failureReason: string | null }}
 */
function validateApiResponse(actual, rules = {}) {
    const { statusCode, responseTime, rawBody } = actual;
    const { expectedStatus, maxResponseTimeMs, expectedFields } = rules;

    // 1. Validate HTTP Status Code
    if (expectedStatus !== undefined && expectedStatus !== null) {
        if (statusCode !== Number(expectedStatus)) {
            return {
                healthy: false,
                failureReason: `Status mismatch: expected ${expectedStatus}, got ${statusCode}`
            };
        }
    } else if (statusCode < 200 || statusCode >= 300) {
        return {
            healthy: false,
            failureReason: `HTTP error status: ${statusCode}`
        };
    }

    // 2. Validate Response Time Threshold (SLA)
    if (maxResponseTimeMs !== undefined && maxResponseTimeMs !== null) {
        const limit = Number(maxResponseTimeMs);
        if (Number.isFinite(limit) && responseTime > limit) {
            return {
                healthy: false,
                failureReason: `Latency exceeded: ${responseTime} ms > ${limit} ms limit`
            };
        }
    }

    // 3. Validate Expected JSON Fields (Business Logic)
    if (expectedFields && typeof expectedFields === "object" && Object.keys(expectedFields).length > 0) {
        let parsedBody;

        try {
            parsedBody = JSON.parse(rawBody);
        } catch {
            return {
                healthy: false,
                failureReason: "Invalid JSON response: could not validate expected fields"
            };
        }

        if (typeof parsedBody !== "object" || parsedBody === null) {
            return {
                healthy: false,
                failureReason: "Response JSON is not an object"
            };
        }

        for (const [key, expectedValue] of Object.entries(expectedFields)) {
            if (!(key in parsedBody)) {
                return {
                    healthy: false,
                    failureReason: `Missing expected field: "${key}"`
                };
            }

            if (parsedBody[key] !== expectedValue) {
                return {
                    healthy: false,
                    failureReason: `Field mismatch for "${key}": expected ${JSON.stringify(expectedValue)}, got ${JSON.stringify(parsedBody[key])}`
                };
            }
        }
    }

    return {
        healthy: true,
        failureReason: null
    };
}

module.exports = { validateApiResponse };