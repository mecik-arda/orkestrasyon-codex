import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getCodexProjectRoot, inspectCodexProjectConfiguration, readCodexProjectPolicyOverride } from "./codex-project-config.js";
import { getPersonalBridgeLayout } from "../subagent-bridge/src/personal-layout.js";

function regularFileExists(filePath) {
  try {
    const stat = fs.lstatSync(filePath);
    return stat.isFile() && !stat.isSymbolicLink();
  } catch {
    return false;
  }
}

function findExecutable(executableName, environment, platform = process.platform) {
  const pathEntries = environment.PATH || environment.Path || "";
  const extensions = platform === "win32"
    ? (environment.PATHEXT || ".COM;.EXE;.BAT;.CMD").split(";")
    : [""];
  for (const directory of pathEntries.split(path.delimiter).filter(Boolean)) {
    for (const extension of extensions) {
      const candidate = path.join(directory, `${executableName}${extension}`);
      if (regularFileExists(candidate)) return true;
    }
  }
  return false;
}

export function buildCodexDiagnostics(projectRoot, environment = process.env, platform = process.platform) {
  const resolvedRoot = fs.realpathSync(projectRoot);
  const config = inspectCodexProjectConfiguration(resolvedRoot);
  const entryPoint = path.join(resolvedRoot, "subagent-bridge", "src", "server.js");
  const prerequisites = {
    node: process.execPath && regularFileExists(process.execPath),
    git: findExecutable("git", environment, platform),
    codexCli: findExecutable("codex", environment, platform),
    hadesEntrypoint: regularFileExists(entryPoint)
  };
  const report = {
    schemaVersion: 1,
    status: config.projectMcpReady && Object.values(prerequisites).every(Boolean) ? "ready" : "needs_attention",
    project: { rootSha256: crypto.createHash("sha256").update(resolvedRoot).digest("hex") },
    projectConfiguration: {
      status: config.status,
      projectMcpReady: config.projectMcpReady,
      hadesRequiredAtStartup: config.hadesRequiredAtStartup,
      checks: config.checks,
      managedChangeCount: config.changes.filter((change) => change.operation !== "match").length,
      preservedUnknownHadesFieldCount: config.preservedUnknownHadesFieldCount
    },
    prerequisites,
    runtime: {
      desktopHades: "not_observed",
      activeRuntimeConfiguration: "not_attested",
      restart: "operator_managed"
    },
    validation: {
      syntheticStdioE2e: "not_run",
      command: "npm run verify:local"
    },
    externalAccess: {
      providerInference: "not_run",
      capabilityProbe: "not_run",
      personalVault: "not_accessed",
      userGlobalCodexConfiguration: "not_read"
    }
  };
  return report;
}

export function buildDiagnosticFailureReport() {
  return { schemaVersion: 1, status: "diagnostic_failed", error: "diagnostic_failed" };
}

export async function checkHadesWorkspacePolicy(projectRoot, projectMcpReady) {
  if (!projectMcpReady) return { status: "project_configuration_needs_update" };
  try {
    const { loadConfiguration } = await import("../subagent-bridge/src/config.js");
    const { resolveTrustedWorkspace } = await import("../subagent-bridge/src/frontends/mcp/workspace-context.js");
    const override = readCodexProjectPolicyOverride(projectRoot);
    const policySource = override ? "project_override" : "user_default";
    const configurationPath = override || getPersonalBridgeLayout().configPath;
    try {
      const configuration = loadConfiguration({ configurationPath });
      resolveTrustedWorkspace(configuration, {}, projectRoot);
      return { status: "accepted", policySource };
    } catch (error) {
      const workspaceErrors = ["workspace_denied", "workspace_outside_allowed_roots", "workspace_missing"];
      const status = workspaceErrors.includes(error.code) ? error.code
        : error.code === "ENOENT" ? "policy_not_found" : "policy_validation_failed";
      return { status, policySource };
    }
  } catch (error) {
    return { status: error.code === "ERR_MODULE_NOT_FOUND" ? "dependencies_missing" : "policy_check_failed" };
  }
}

export async function main() {
  const argumentsList = process.argv.slice(2);
  if (argumentsList.length > 1 || (argumentsList.length === 1 && argumentsList[0] !== "--workspace-policy")) {
    process.stderr.write("Use --workspace-policy to check local Hades policy admission.\n");
    process.exitCode = 2;
    return;
  }
  try {
    const projectRoot = getCodexProjectRoot(fileURLToPath(import.meta.url));
    const report = buildCodexDiagnostics(projectRoot);
    if (argumentsList.length === 1) {
      const policy = await checkHadesWorkspacePolicy(projectRoot, report.projectConfiguration.projectMcpReady);
      report.runtime.workspacePolicy = policy;
      if (policy.status !== "accepted") report.status = "needs_attention";
    }
    process.stdout.write(`${JSON.stringify(report)}\n`);
    if (report.status !== "ready") process.exitCode = 1;
  } catch {
    process.stderr.write(`${JSON.stringify(buildDiagnosticFailureReport())}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) await main();
