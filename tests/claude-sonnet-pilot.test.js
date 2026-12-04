import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createAdapter } from "../subagent-bridge/src/adapters/agent-adapter-base.js";
import { buildAntigravityArgs } from "../subagent-bridge/src/adapters/antigravity-adapter.js";
import { createSubagentMcpServer } from "../subagent-bridge/src/frontends/mcp/server.js";
import { createBridgeRuntime } from "../subagent-bridge/src/runtime/bridge-runtime.js";
import { createFailureSubagentResult, createSuccessSubagentResult } from "../subagent-bridge/src/schemas/core-schemas.js";
import { createMcpToolHandlers, publicToolSchemas } from "../subagent-bridge/src/frontends/mcp/tools.js";
import { validateClaudeSonnetAcceptanceOutput } from "../subagent-bridge/src/services/claude-sonnet-acceptance.js";
import { evaluateClaudeSonnetAcceptance } from "./support/claude-sonnet-acceptance.js";

function configuration(root) {
  return {
    statePaths: { logs: path.join(root, "logs"), state: path.join(root, "state"), cache: path.join(root, "cache") },
    allowedRoots: [root],
    antigravity: { timeoutMs: 300000, maxRetries: 2, defaultMode: "read_only", allowedModes: ["read_only"] },
    orchestration: {
      taskProfiles: { acceptanceFallback: { target: "claude_sonnet", model: "claude_sonnet", mode: "read_only", priority: 1, cacheable: false, fallbackTargets: [{ target: "antigravity", model: "gemini_4_hydrogen_high" }] } },
      acceptancePilots: { claudeSonnet: { enabled: true } },
      scheduler: { maxQueuedPerWorkspace: 10, staleLockMs: 60000, leaseHeartbeatMs: 1000 },
      readOnlyCache: { enabled: false, ttlMs: 1000, maxEntryBytes: 1024 },
      circuitBreaker: { failureThreshold: 5, windowMs: 60000, openMs: 30000 }
    },
    reliability: { maxAttempts: 3, maxSchemaRepairAttempts: 2, maxRetryCostUsd: 1, maxRetryCostReserveUsd: 0.1, maxUnknownAttemptCostUsd: 0.1, baseRetryDelayMs: 1, maxRetryDelayMs: 2, maxTotalDurationMs: 300000 },
    state: {}
  };
}

function fakeAdapter(execute) {
  const adapter = createAdapter("antigravity", { canRead: true, canWrite: true, supportsSandbox: true, supportsModelSelection: true });
  adapter.execute = execute;
  return adapter;
}

function validPilotResult(request) {
  return createSuccessSubagentResult("antigravity", request.model, {
    requestedModel: "claude_sonnet",
    resolvedModel: "claude-sonnet-4-6",
    result: "{\"result\":42}",
    webEvidence: null,
    metrics: { totalCostUsd: null, diagnostics: { stdoutBytes: 20 } }
  });
}

function validHydrogenResult(request) {
  return createSuccessSubagentResult("antigravity", request.model, {
    requestedModel: request.model,
    resolvedModel: "gemini-4-hydrogen-high",
    result: "{\"result\":42}",
    webEvidence: null,
    metrics: { totalCostUsd: null, diagnostics: { stdoutBytes: 20 } }
  });
}

test("Claude Sonnet pilot MCP surface is fixed, strict, and disabled by default", async (t) => {
  assert.equal(publicToolSchemas.runClaudeSonnetAcceptancePilot.safeParse({}).success, true);
  assert.equal(publicToolSchemas.runClaudeSonnetAcceptancePilot.safeParse({ prompt: "override" }).success, false);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-sonnet-pilot-tool-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let calls = 0;
  const disabled = createMcpToolHandlers({ runtime: { run: async () => { calls += 1; } }, trustedWorkspace: root, configuration: { orchestration: { acceptancePilots: { claudeSonnet: { enabled: false } } } } });
  await assert.rejects(disabled.runClaudeSonnetAcceptancePilot(), /disabled/u);
  assert.equal(calls, 0);
});

test("Claude Sonnet pilot fixes model, task, context and output cap at the host", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-sonnet-pilot-host-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let request;
  const handlers = createMcpToolHandlers({ runtime: { run: async (value) => { request = value; return validPilotResult(value); } }, trustedWorkspace: root, configuration: { orchestration: { acceptancePilots: { claudeSonnet: { enabled: true } } } } });
  const response = await handlers.runClaudeSonnetAcceptancePilot({});
  assert.equal(response.isError, false);
  assert.equal(request.target, "claude_sonnet");
  assert.equal(request.model, "claude_sonnet");
  assert.equal(request.mode, "read_only");
  assert.equal(request.timeoutMs, 60000);
  assert.equal(request.maxOutputBytes, 65536);
  assert.equal(request.claudeSonnetAcceptancePilot, true);
  assert.equal(request.profile, undefined);
  assert.equal(request.prompt.includes("6 × 7"), true);
});

test("Claude Sonnet pilot strict empty input is enforced by the actual MCP client before runtime", async () => {
  let runtimeCalls = 0;
  const server = createSubagentMcpServer({
    runtime: { run: async (request) => { runtimeCalls += 1; return validPilotResult(request); } },
    trustedWorkspace: process.cwd(),
    configuration: { orchestration: { acceptancePilots: { claudeSonnet: { enabled: true } } } }
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "claude-sonnet-pilot-contract-test", version: "1.0.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    const { tools } = await client.listTools();
    const pilot = tools.find((tool) => tool.name === "run_claude_sonnet_acceptance_pilot");
    assert.ok(pilot);
    assert.deepEqual(pilot.inputSchema.properties, {});
    assert.deepEqual(pilot.inputSchema.required || [], []);
    const rejected = await client.callTool({ name: "run_claude_sonnet_acceptance_pilot", arguments: { prompt: "override" } });
    assert.equal(rejected.isError, true);
    assert.equal(runtimeCalls, 0);
    const accepted = await client.callTool({ name: "run_claude_sonnet_acceptance_pilot", arguments: {} });
    assert.equal(accepted.isError, false);
    assert.equal(runtimeCalls, 1);
  } finally {
    await client.close();
  }
});

test("Claude Sonnet pilot fails closed while its model alias is retired", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-sonnet-pilot-count-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let attempts = 0;
  const adapter = fakeAdapter(async () => { attempts += 1; return validHydrogenResult({ model: "gemini_4_hydrogen_high" }); });
  const runtime = createBridgeRuntime({ configuration: configuration(root), adapters: { antigravity: adapter }, sleep: async () => {} });
  const result = await runtime.run({ target: "profile", prompt: "fixed", profile: "acceptanceFallback", mode: "read_only", caller: "codexDesktop", delegationDepth: 0, trustedWorkspace: root, timeoutMs: 60000, maxOutputBytes: 65536, claudeSonnetAcceptancePilot: true, resultValidator: validateClaudeSonnetAcceptanceOutput });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "model_access_denied");
  assert.equal(attempts, 0);
  assert.equal(result.metrics?.adapterAttempts, 0);
  assert.equal(evaluateClaudeSonnetAcceptance({ isError: true, structuredContent: result }).accepted, false);
});

test("pilot CLI args omit workspace grants while normal Antigravity calls retain them", () => {
  const base = { model: "gemini_4_hydrogen_high", mode: "read_only", workspace: "C:\\workspace", prompt: "fixed" };
  const pilotArgs = buildAntigravityArgs({ ...base, noWorkspaceContext: true }, { antigravity: { executable: "agy" } }).args;
  const normalArgs = buildAntigravityArgs(base, { antigravity: { executable: "agy" } }).args;
  assert.equal(pilotArgs.includes("--add-dir"), false);
  assert.equal(normalArgs.includes("--add-dir"), true);
});

test("Claude Sonnet pilot MCP request fails before the retired provider is called", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-sonnet-pilot-retired-mcp-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let attempts = 0;
  const adapter = fakeAdapter(async () => { attempts += 1; return validHydrogenResult({ model: "gemini_4_hydrogen_high" }); });
  const runtime = createBridgeRuntime({ configuration: configuration(root), adapters: { antigravity: adapter }, sleep: async () => {} });
  const handlers = createMcpToolHandlers({ runtime, trustedWorkspace: root, configuration: configuration(root) });
  const result = await handlers.runClaudeSonnetAcceptancePilot({});
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /model_access_denied|disabled by the current access policy/u);
  assert.equal(attempts, 0);
});

test("ordinary Antigravity requests keep the configured retry behavior", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-sonnet-pilot-normal-retry-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let attempts = 0;
  const adapter = fakeAdapter(async (request) => {
    attempts += 1;
    if (attempts === 1) return createFailureSubagentResult("antigravity", request.model, { error: "temporary provider failure", retryable: true, exitCode: 1, reason: "server" });
    return validHydrogenResult(request);
  });
  const runtime = createBridgeRuntime({ configuration: configuration(root), adapters: { antigravity: adapter }, sleep: async () => {} });
  const result = await runtime.run({ target: "gemini_4_hydrogen_high", prompt: "ordinary read-only task", model: "gemini_4_hydrogen_high", mode: "read_only", caller: "codexDesktop", delegationDepth: 0, trustedWorkspace: root, timeoutMs: 60000 });
  assert.equal(result.ok, true);
  assert.equal(attempts, 2);
  assert.equal(result.metrics.adapterAttempts, 2);
});
