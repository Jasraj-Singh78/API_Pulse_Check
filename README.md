# PulseCheck — API Reliability & Incident Diagnosis Platform

PulseCheck is an academic prototype that demonstrates how a development/operations team can investigate API reliability. It combines functional API checks, sequential workflow execution, dependency-aware diagnosis, monitoring history, and a rule-based incident report.

> **Important demo limitation:** the sample service URLs use JSONPlaceholder, a public sample-API provider. The names Checkout, Order, and Payment represent simulated service roles only. No real customer, order, or payment data is processed.

## Run the project

Requirements: Node.js 18 or later (the project uses the built-in `fetch` API).

```bash
npm start
```

Run the built-in checks (no additional packages required):

```bash
npm test
```

Open **http://localhost:3000** in your browser. The backend uses Node.js core modules and local JSON files; no `npm install` is required for the current implementation.

## What each feature does

1. **Functional API check** — `monitorController.js` sends an HTTP request, measures elapsed time, captures the response and saves the result. `validator.js` checks the HTTP status, optional response-time limit, and optional JSON field/value expectations. A `200 OK` response can still fail if its data does not meet the expected contract.
2. **Multi-step workflow** — `workflowRunner.js` calls each configured API step sequentially. It stops progressing after the first failed step and marks later steps as skipped. `workflowController.js` stores the run in `data/workflows.json`.
3. **Dependency diagnosis** — `dependencyAnalyzer.js` walks the configured dependency chain and compares each service URL with its latest saved monitoring result. It reports a *candidate* failure source, not a proven root cause. Run checks for the configured URLs before diagnosing; otherwise statuses may be `unknown`.
4. **Incident report** — `incidentReporter.js` combines failed endpoint checks, failed workflows, dependency mappings, and historical latency baselines. Its recommendations are deterministic rules, not AI-generated conclusions. The dashboard can download the report as JSON.
5. **History and summary cards** — saved endpoint checks are read from `data/history.json`; the dashboard calculates total, successful, failed, and average response-time figures from that history.

## Suggested viva demonstration

1. Click **Load healthy API example**, then **Check API**. This preset expects `completed: false`, matching the current `/todos/1` sample response. Explain that the API is considered healthy only when its response meets the configured expectations.
2. Click **Load functional-failure example**, then **Check API**. The endpoint is expected to return HTTP 200, but the expected `completed` value is deliberately wrong. This demonstrates functional validation beyond uptime/status checking.
3. Under Workflows, click **Load passing flow** and run it. Then click **Load failure flow** and run it. The passing flow expects `completed: false` and should pass. The failure flow expects `completed: true`, creating an intentional mismatch; the third step should be skipped.
4. For dependency diagnosis, run checks for the three configured service URLs individually (profile, todos, and posts URLs shown in `data/dependencies.json`). Then select a service and click **Diagnose Service**.
5. Generate the incident report and download its JSON evidence.

## Architecture

- `app.js` — starts the HTTP server.
- `src/server.js` — creates the Node.js `http` server and dispatches requests to route handlers; also serves the static dashboard.
- `src/routes/` — maps HTTP paths and methods to controller functions.
- `src/controllers/` — handles request data and coordinates feature operations.
- `src/utils/` — reusable validation, workflow, dependency, reporting, event, file, stream, and buffer logic.
- `public/` — HTML, CSS, and browser JavaScript dashboard.
- `data/` — local JSON persistence for checks, workflows, and dependency configuration.

## Honest scope and production considerations

This is a learning/demo prototype, not a production monitoring service. It has no authentication, distributed storage, alert delivery, or automatic continuous polling. Local JSON files are simple for a classroom demo but are not suitable for concurrent production workloads. A production deployment should also restrict user-supplied URLs to prevent server-side request forgery (SSRF), add request-size limits and authentication, and use a database/queue and controlled monitoring workers.
