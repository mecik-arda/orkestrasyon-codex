import { fileURLToPath } from "node:url";
import { applyCodexProjectConfiguration, getCodexProjectRoot, inspectCodexProjectConfiguration } from "./codex-project-config.js";
import { buildConfigurationFailureReport } from "./codex-project-config-report.js";

const [action, startupMode, ...extraArguments] = process.argv.slice(2);
const requiredAtStartup = startupMode === "--optional-hades" ? false : startupMode === "--require-hades" ? true : undefined;
let projectRoot = null;
if (!new Set(["--write", "--check"]).has(action)
  || extraArguments.length > 0
  || (startupMode !== undefined && (action !== "--write" || requiredAtStartup === undefined))) {
  process.stderr.write("Use --write [--optional-hades|--require-hades] to update the managed Hades MCP entry or --check for a read-only diagnostic.\n");
  process.exitCode = 2;
} else {
  try {
    projectRoot = getCodexProjectRoot(fileURLToPath(import.meta.url));
    const report = action === "--write"
      ? await applyCodexProjectConfiguration(projectRoot, { requiredAtStartup })
      : inspectCodexProjectConfiguration(projectRoot);
    process.stdout.write(`${JSON.stringify(report)}\n`);
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    let currentConfigurationStatus = "not_observed";
    if (action === "--write" && projectRoot !== null) {
      try {
        currentConfigurationStatus = inspectCodexProjectConfiguration(projectRoot).status;
      } catch {
        currentConfigurationStatus = "unavailable";
      }
    }
    process.stderr.write(`${JSON.stringify(buildConfigurationFailureReport(action, error, currentConfigurationStatus))}\n`);
    process.exitCode = 1;
  }
}
