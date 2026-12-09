import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkPersistentMemory, copyPersistentMemoryAcrossScopes, readPersistentMemory, searchPersistentMemory, storePersistentMemory } from "../subagent-bridge/src/memory.js";
import { createMemoryHook } from "../subagent-bridge/src/services/memory-hook.js";
import { bindMemoryScope, memoryScopeHash } from "../subagent-bridge/src/services/memory-scope.js";

function createFixture(context) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hades-memory-scope-"));
  context.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const workspaceA = path.join(root, "project-a");
  const workspaceB = path.join(root, "project-b");
  const stateRoot = path.join(root, "personal-state");
  const legacyVaultRoot = path.join(root, "legacy-vault");
  fs.mkdirSync(workspaceA, { recursive: true });
  fs.mkdirSync(workspaceB, { recursive: true });
  fs.mkdirSync(legacyVaultRoot, { recursive: true });
  const configuration = {
    allowedRoots: [root],
    packageRoot: root,
    statePaths: { state: stateRoot, logs: path.join(stateRoot, "logs"), cache: path.join(stateRoot, "cache") },
    memory: {
      enabled: true,
      vaultRootPath: legacyVaultRoot,
      scopeStorageRootPath: path.join(stateRoot, "memory-scopes"),
      shared: { enabled: false, allowedWorkspaceHashes: [] },
      legacyWorkspaceHash: null,
      hookWorkspaceHashes: [],
      allowedWriteFolders: ["00_Inbox", "03_Resources"],
      ignoredDirectories: ["05_Attachments", "node_modules"],
      maxIndexedFiles: 100,
      maxSearchResults: 10,
      maxSearchFileBytes: 131072,
      maxExcerptCharacters: 300,
      maxReadBytes: 262144,
      maxWriteBytes: 65536,
      auditMaxBytes: 1048576,
      reviewDefaults: { sourceStalenessDays: 365, maxDuplicateGroups: 20, maxReadBytesPerFile: 32768 }
    }
  };
  return { root, workspaceA, workspaceB, stateRoot, legacyVaultRoot, configuration };
}

function draftInput(relativePath, overrides = {}) {
  return {
    relativePath,
    title: "Scope testi notu",
    content: "Bu not yalnız seçilen Hades proje scope alanında bulunmalı.",
    tags: ["scope", "proje"],
    sources: [],
    confidence: "medium",
    verificationStatus: "user-provided",
    taskId: "memory-scope-test",
    stage: "draft",
    ...overrides
  };
}

function storeDraft(configuration, input = draftInput("00_Inbox/Scope.md")) {
  return storePersistentMemory(configuration, input);
}

test("proje scope'ları workspace hash'iyle ayrılır ve yeni scope boş başlar", (context) => {
  const fixture = createFixture(context);
  const projectA = bindMemoryScope(fixture.configuration, fixture.workspaceA);
  const projectB = bindMemoryScope(fixture.configuration, fixture.workspaceB);
  assert.notEqual(projectA.memory.scopeId, projectB.memory.scopeId);
  assert.equal(projectA.memory.workspaceHash, memoryScopeHash(fixture.workspaceA));
  assert.equal(projectA.memory.scopeRootPath, path.join(fixture.configuration.memory.scopeStorageRootPath, "projects", memoryScopeHash(fixture.workspaceA)));
  assert.equal(fs.existsSync(projectA.memory.scopeRootPath), false);
  const stored = storeDraft(projectA);
  assert.equal(stored.created, true);
  assert.equal(searchPersistentMemory(projectA, { query: "seçilen Hades proje", limit: 5, includeDrafts: true }).matches.length, 1);
  assert.equal(searchPersistentMemory(projectB, { query: "seçilen Hades proje", limit: 5, includeDrafts: true }).matches.length, 0);
  assert.throws(() => readPersistentMemory(projectB, { relativePath: "00_Inbox/Scope.md" }), /bulunamadı/u);
});

test("shared scope kapalıyken veya workspace allowlist dışında erişim verilmez", (context) => {
  const fixture = createFixture(context);
  assert.throws(() => bindMemoryScope(fixture.configuration, fixture.workspaceA, "shared"), /Shared memory is disabled/);
  const enabled = {
    ...fixture.configuration,
    memory: {
      ...fixture.configuration.memory,
      shared: { enabled: true, allowedWorkspaceHashes: [memoryScopeHash(fixture.workspaceA)] }
    }
  };
  assert.equal(bindMemoryScope(enabled, fixture.workspaceA, "shared").memory.scopeKind, "shared");
  assert.throws(() => bindMemoryScope(enabled, fixture.workspaceB, "shared"), /not authorized/);
});

test("shared promotion exact hash ile kopyalar, proje taslağını ve legacy kaynağını korur", (context) => {
  const fixture = createFixture(context);
  const workspaceHash = memoryScopeHash(fixture.workspaceA);
  const configuration = {
    ...fixture.configuration,
    memory: {
      ...fixture.configuration.memory,
      shared: { enabled: true, allowedWorkspaceHashes: [workspaceHash] },
      legacyWorkspaceHash: workspaceHash
    }
  };
  const project = bindMemoryScope(configuration, fixture.workspaceA);
  const projectDraft = draftInput("00_Inbox/Project.md");
  const projectStored = storeDraft(project, projectDraft);
  const shared = bindMemoryScope(configuration, fixture.workspaceA, "shared");
  assert.throws(() => copyPersistentMemoryAcrossScopes(project, shared, {
    sourceRelativePath: projectStored.relativePath,
    targetRelativePath: "03_Resources/Project.md",
    expectedSourceSha256: "0".repeat(64)
  }), /eşzamanlı değişmiş/);
  const sharedResult = copyPersistentMemoryAcrossScopes(project, shared, {
    sourceRelativePath: projectStored.relativePath,
    targetRelativePath: "03_Resources/Project.md",
    expectedSourceSha256: projectStored.sha256
  });
  assert.equal(sharedResult.copiedToScope, "shared");
  assert.equal(sharedResult.sourceRetained, true);
  assert.equal(fs.existsSync(path.join(project.memory.scopeRootPath, projectStored.relativePath)), true);
  assert.match(readPersistentMemory(shared, { relativePath: "03_Resources/Project.md" }).content, /yalnız seçilen Hades proje scope/);

  const legacyContents = ["---", 'title: "Legacy notu"', 'stage: "published"', 'confidence: "medium"', 'verification: "user-provided"', "---", "", "legacy project note content.", ""].join("\n");
  const legacyPath = path.join(fixture.legacyVaultRoot, "03_Resources", "Legacy.md");
  fs.mkdirSync(path.dirname(legacyPath), { recursive: true });
  fs.writeFileSync(legacyPath, legacyContents, "utf8");
  const legacy = bindMemoryScope(configuration, fixture.workspaceA, "legacy");
  const legacyHash = crypto.createHash("sha256").update(legacyContents).digest("hex");
  const legacyResult = copyPersistentMemoryAcrossScopes(legacy, project, {
    sourceRelativePath: "03_Resources/Legacy.md",
    targetRelativePath: "03_Resources/Imported.md",
    expectedSourceSha256: legacyHash
  });
  assert.equal(legacyResult.sourceRetained, true);
  assert.equal(fs.readFileSync(legacyPath, "utf8"), legacyContents);
  assert.equal(fs.readFileSync(path.join(project.memory.scopeRootPath, "03_Resources", "Imported.md"), "utf8"), legacyContents);
});

test("legacy Vault yalnız atanmış workspace için salt okunur açılır", (context) => {
  const fixture = createFixture(context);
  const workspaceHash = memoryScopeHash(fixture.workspaceA);
  const configuration = {
    ...fixture.configuration,
    memory: { ...fixture.configuration.memory, legacyWorkspaceHash: workspaceHash }
  };
  assert.equal(bindMemoryScope(configuration, fixture.workspaceA, "legacy").memory.scopeReadOnly, true);
  assert.equal(checkPersistentMemory(bindMemoryScope(configuration, fixture.workspaceA, "legacy")).writable, false);
  assert.throws(() => bindMemoryScope(configuration, fixture.workspaceB, "legacy"), /not explicitly authorized/);
  assert.throws(() => bindMemoryScope(fixture.configuration, fixture.workspaceA, "legacy"), /not explicitly authorized/);
});

test("memory hook yalnız trusted workspace ve exact hook allowlist eşleşince arar", async (context) => {
  const fixture = createFixture(context);
  const workspaceHash = memoryScopeHash(fixture.workspaceA);
  let searchCount = 0;
  const hook = createMemoryHook({
    configurationLoader: () => ({
      ...fixture.configuration,
      memory: { ...fixture.configuration.memory, hookWorkspaceHashes: [workspaceHash] }
    }),
    trustedWorkspace: fixture.workspaceA,
    search: (configuration) => {
      searchCount += 1;
      assert.equal(configuration.memory.scopeKind, "project");
      return { matches: [] };
    }
  });
  assert.equal(await hook({ query: "workspace notu", workingDirectory: fixture.workspaceA }), "");
  assert.equal(searchCount, 1);
  assert.equal(await hook({ query: "workspace notu", workingDirectory: fixture.workspaceB }), "");
  assert.equal(searchCount, 1);
  const unallowlistedHook = createMemoryHook({
    configurationLoader: () => fixture.configuration,
    trustedWorkspace: fixture.workspaceA,
    search: () => {
      searchCount += 1;
      return { matches: [] };
    }
  });
  assert.equal(await unallowlistedHook({ query: "workspace notu", workingDirectory: fixture.workspaceA }), "");
  assert.equal(searchCount, 1);
});

test("memory scope symlink kökünü reddeder", (context) => {
  const fixture = createFixture(context);
  const storagePath = fixture.configuration.memory.scopeStorageRootPath;
  const outsidePath = path.join(fixture.root, "outside-storage");
  fs.mkdirSync(outsidePath, { recursive: true });
  fs.mkdirSync(path.dirname(storagePath), { recursive: true });
  try {
    fs.symlinkSync(outsidePath, storagePath, "junction");
  } catch (error) {
    if (["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) return context.skip("symbolic link creation unavailable");
    throw error;
  }
  assert.throws(() => bindMemoryScope(fixture.configuration, fixture.workspaceA), /unsafe|outside/u);
});
