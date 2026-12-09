import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { canonicalizeTrustedWorkspace } from "../runtime/bridge-runtime.js";
import { validateWorkspace } from "../config.js";

const workspaceHashPattern = /^[a-f0-9]{64}$/u;

function normalizePathForComparison(value) {
  const resolved = path.resolve(value).replace(/[\\/]+$/u, "");
  return process.platform === "win32" ? resolved.toLocaleLowerCase("en-US") : resolved;
}

function isPathInside(parentPath, candidatePath) {
  const relative = path.relative(parentPath, candidatePath);
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative));
}

function assertNoSymlinkPath(candidatePath) {
  const resolved = path.resolve(candidatePath);
  const root = path.parse(resolved).root;
  let current = root;
  const segments = resolved.slice(root.length).split(path.sep).filter(Boolean);
  for (const segment of segments) {
    current = path.join(current, segment);
    try {
      const status = fs.lstatSync(current);
      if (status.isSymbolicLink() || !status.isDirectory()) throw new Error("Memory scope path is unsafe");
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
  }
}

function ensureDirectoryPath(candidatePath) {
  const resolved = path.resolve(candidatePath);
  const root = path.parse(resolved).root;
  let current = root;
  for (const segment of resolved.slice(root.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    try {
      const status = fs.lstatSync(current);
      if (!status.isDirectory() || status.isSymbolicLink()) throw new Error("Memory scope path is unsafe");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      try {
        fs.mkdirSync(current);
      } catch (mkdirError) {
        if (mkdirError.code !== "EEXIST") throw mkdirError;
      }
      const status = fs.lstatSync(current);
      if (!status.isDirectory() || status.isSymbolicLink()) throw new Error("Memory scope path is unsafe");
    }
  }
  return resolved;
}

function assertScopeStorageRoot(configuration) {
  const stateRoot = configuration.memory.scopeBaseStatePath || configuration.statePaths?.state;
  const storageRoot = configuration.memory.scopeStorageRootPath || (typeof stateRoot === "string" ? path.join(stateRoot, "memory-scopes") : null);
  if (typeof storageRoot !== "string" || !path.isAbsolute(storageRoot) || typeof stateRoot !== "string" || !path.isAbsolute(stateRoot)) {
    throw new Error("Memory scope storage is not configured");
  }
  const normalizedStorageRoot = path.resolve(storageRoot);
  const normalizedStateRoot = path.resolve(stateRoot);
  if (!isPathInside(normalizedStateRoot, normalizedStorageRoot) || normalizedStateRoot === normalizedStorageRoot) {
    throw new Error("Memory scope storage must be inside the personal state directory");
  }
  const legacyRoot = configuration.memory.legacyVaultRootPath || configuration.memory.vaultRootPath;
  if (typeof legacyRoot === "string") {
    const normalizedLegacyRoot = path.resolve(legacyRoot);
    if (isPathInside(normalizedLegacyRoot, normalizedStorageRoot) || isPathInside(normalizedStorageRoot, normalizedLegacyRoot)) {
      throw new Error("Legacy Vault and scoped memory storage must remain separate");
    }
  }
  assertNoSymlinkPath(normalizedStateRoot);
  assertNoSymlinkPath(normalizedStorageRoot);
  return normalizedStorageRoot;
}

function resolveCanonicalWorkspace(trustedWorkspace) {
  if (typeof trustedWorkspace !== "string" || !path.isAbsolute(trustedWorkspace)) {
    throw new Error("Trusted workspace is required for memory access");
  }
  return canonicalizeTrustedWorkspace(trustedWorkspace);
}

function createWorkspaceHash(canonicalWorkspace) {
  return createHash("sha256").update(canonicalWorkspace).digest("hex");
}

function ensureScopePath(configuration, scopeRootPath) {
  const storageRoot = assertScopeStorageRoot(configuration);
  if (!isPathInside(storageRoot, path.resolve(scopeRootPath)) || path.resolve(scopeRootPath) === storageRoot) {
    throw new Error("Memory scope path is outside its storage root");
  }
  assertNoSymlinkPath(path.resolve(scopeRootPath));
  if (fs.existsSync(scopeRootPath)) {
    const status = fs.lstatSync(scopeRootPath);
    if (!status.isDirectory() || status.isSymbolicLink()) throw new Error("Memory scope root is unsafe");
    const canonicalScopeRoot = fs.realpathSync(scopeRootPath);
    if (!isPathInside(storageRoot, canonicalScopeRoot)) throw new Error("Memory scope root is outside its storage root");
  }
  return path.resolve(scopeRootPath);
}

export function resolveMemoryScope(configuration, trustedWorkspace, requestedScope = "project") {
  if (!configuration.memory?.enabled) throw new Error("Persistent memory is disabled");
  if (requestedScope !== "project" && requestedScope !== "shared" && requestedScope !== "legacy") throw new Error("Invalid memory scope");
  const canonicalWorkspace = resolveCanonicalWorkspace(trustedWorkspace);
  const workspaceHash = createWorkspaceHash(canonicalWorkspace);
  const storageRoot = assertScopeStorageRoot(configuration);
  if (isPathInside(canonicalWorkspace, storageRoot) || isPathInside(storageRoot, canonicalWorkspace)) {
    throw new Error("Workspace and memory scope storage must remain separate");
  }
  const sharedConfiguration = configuration.memory.shared || { enabled: false, allowedWorkspaceHashes: [] };
  if (requestedScope === "shared" && sharedConfiguration.enabled !== true) {
    throw new Error("Shared memory is disabled");
  }
  if (requestedScope === "shared" && !sharedConfiguration.allowedWorkspaceHashes.includes(workspaceHash)) {
    throw new Error("This workspace is not authorized for shared memory");
  }
  if (requestedScope === "legacy" && configuration.memory.legacyWorkspaceHash !== workspaceHash) {
    throw new Error("Legacy memory is not explicitly authorized for this workspace");
  }
  const scopeId = requestedScope === "shared" ? "shared" : `${requestedScope}-${workspaceHash}`;
  const scopeRootPath = requestedScope === "shared"
    ? path.join(storageRoot, "shared")
    : requestedScope === "legacy"
      ? configuration.memory.vaultRootPath
      : path.join(storageRoot, "projects", workspaceHash);
  let validatedScopeRootPath;
  if (requestedScope === "legacy") {
    if (!fs.existsSync(scopeRootPath)) throw new Error("Legacy Vault is unavailable");
    const status = fs.lstatSync(scopeRootPath);
    if (!status.isDirectory() || status.isSymbolicLink()) throw new Error("Legacy Vault is unsafe");
    validatedScopeRootPath = fs.realpathSync(scopeRootPath);
  } else {
    validatedScopeRootPath = ensureScopePath(configuration, scopeRootPath);
  }
  return {
    scope: requestedScope,
    scopeId,
    workspaceHash,
    canonicalWorkspace,
    storageRoot,
    vaultRootPath: validatedScopeRootPath
  };
}

export function bindMemoryScope(configuration, trustedWorkspace, requestedScope = "project") {
  const resolved = resolveMemoryScope(configuration, trustedWorkspace, requestedScope);
  const scopeStateRoot = path.join(resolved.storageRoot, "state", resolved.scopeId);
  assertNoSymlinkPath(scopeStateRoot);
  return {
    ...configuration,
    statePaths: {
      ...configuration.statePaths,
      state: path.join(scopeStateRoot, "state"),
      logs: path.join(scopeStateRoot, "logs")
    },
    memory: {
      ...configuration.memory,
      legacyVaultRootPath: configuration.memory.vaultRootPath,
      scopeBaseStatePath: configuration.memory.scopeBaseStatePath || configuration.statePaths?.state,
      scopeStorageRootPath: resolved.storageRoot,
      vaultRootPath: resolved.vaultRootPath,
      scopeRootPath: resolved.vaultRootPath,
      scopeId: resolved.scopeId,
      scopeKind: resolved.scope,
      scopeReadOnly: resolved.scope === "legacy",
      workspaceHash: resolved.workspaceHash
    }
  };
}

export function resolveMemoryHookScope(configuration, trustedWorkspace, hookWorkingDirectory) {
  if (!trustedWorkspace || !hookWorkingDirectory) throw new Error("Trusted hook workspace is unavailable");
  const deniedRoots = [
    ...(configuration.deepseek?.deniedRootPaths || []),
    ...(configuration.workspacePolicy?.antigravityDeniedRootPaths || []),
    configuration.memory.vaultRootPath,
    configuration.memory.scopeStorageRootPath
  ].filter(Boolean);
  let validatedWorkspace;
  try {
    validatedWorkspace = validateWorkspace(trustedWorkspace, configuration.allowedRoots || [], deniedRoots);
  } catch {
    throw new Error("Trusted hook workspace is not allowed");
  }
  const trustedCanonicalWorkspace = resolveCanonicalWorkspace(validatedWorkspace);
  const inputCanonicalWorkspace = resolveCanonicalWorkspace(hookWorkingDirectory);
  if (normalizePathForComparison(trustedCanonicalWorkspace) !== normalizePathForComparison(inputCanonicalWorkspace)) {
    throw new Error("Hook working directory does not match its trusted workspace");
  }
  const workspaceHash = createWorkspaceHash(trustedCanonicalWorkspace);
  if (!configuration.memory.hookWorkspaceHashes?.includes(workspaceHash)) {
    throw new Error("Hook workspace is not authorized for memory retrieval");
  }
  return bindMemoryScope(configuration, trustedCanonicalWorkspace, "project");
}

export function ensureScopedMemoryRoot(configuration) {
  if (!configuration.memory.scopeId || !configuration.memory.scopeStorageRootPath) {
    throw new Error("Scoped memory configuration is required");
  }
  if (configuration.memory.scopeReadOnly === true) throw new Error("Legacy memory is read-only");
  const storageRoot = assertScopeStorageRoot(configuration);
  const scopeRootPath = ensureScopePath(configuration, configuration.memory.scopeRootPath);
  ensureDirectoryPath(scopeRootPath);
  const canonicalScopeRoot = fs.realpathSync(scopeRootPath);
  if (!isPathInside(storageRoot, canonicalScopeRoot)) throw new Error("Memory scope root is outside its storage root");
  ensureScopedMemoryState(configuration);
  return canonicalScopeRoot;
}

export function ensureScopedMemoryState(configuration) {
  if (!configuration.memory.scopeId || !configuration.memory.scopeStorageRootPath) {
    throw new Error("Scoped memory configuration is required");
  }
  assertScopeStorageRoot(configuration);
  const statePath = configuration.statePaths?.state;
  const logsPath = configuration.statePaths?.logs;
  if (typeof statePath !== "string" || typeof logsPath !== "string") throw new Error("Memory scope state is not configured");
  ensureDirectoryPath(statePath);
  ensureDirectoryPath(logsPath);
  return { statePath, logsPath };
}

export function memoryScopeHash(trustedWorkspace) {
  return createWorkspaceHash(resolveCanonicalWorkspace(trustedWorkspace));
}
