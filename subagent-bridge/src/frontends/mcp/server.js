import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createRequire } from "node:module";
import { z } from "zod";
import { ANTIGRAVITY_ACTIVE_MODEL_ALIASES, ANTIGRAVITY_DISABLED_MODEL_ALIASES } from "../../adapters/antigravity-adapter.js";
import { analyzePersistentMemoryWrite, checkPersistentMemory, copyPersistentMemoryAcrossScopes, promotePersistentMemory, readPersistentMemory, reviewPersistentMemory, searchPersistentMemory, storePersistentMemory } from "../../memory.js";
import { bindMemoryScope } from "../../services/memory-scope.js";
import { capabilityProbeSchema, capabilityStatusValues, workspaceReadStatusValues } from "../../schemas/core-schemas.js";
import { analyzeMemorySchema, checkMemorySchema, createMcpToolHandlers, parseMemoryToolInput, promoteMemorySchema, publicToolSchemas, antigravityProbeSchema, readMemorySchema, reviewMemorySchema, searchMemorySchema, storeMemorySchema } from "./tools.js";
import { createRuleAttestation, RULE_ATTESTATION_MIME_TYPE, RULE_ATTESTATION_NAME, RULE_ATTESTATION_URI } from "./rule-attestation.js";
import { createWorkspaceIdentity, WORKSPACE_IDENTITY_MIME_TYPE, WORKSPACE_IDENTITY_NAME, WORKSPACE_IDENTITY_URI } from "./workspace-identity.js";

const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};
const require = createRequire(import.meta.url);
const { version: packageVersion } = require("../../../../package.json");

const executionAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true
};

const externalReadOnlyExecutionAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true
};

function errorResponse(error) {
  return {
    isError: true,
    content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }]
  };
}

function publicToolInputSchema(schema) {
  let current = schema;
  while (current instanceof z.ZodEffects) current = current.innerType();
  return current.strict();
}

function safe(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

function safeMemory(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      const response = errorResponse(error);
      response.content[0].text = response.content[0].text.replace(/(?:[A-Za-z]:[\\/]|\/)[^\r\n]*/gu, "<path>");
      return response;
    }
  };
}

function safeHealth(handler) {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch {
      return errorResponse(new Error("health check unavailable"));
    }
  };
}

function memoryScopeResult(result, scopedConfiguration) {
  return {
    ...result,
    scope: scopedConfiguration.memory.scopeKind,
    scopeId: scopedConfiguration.memory.scopeId,
    workspaceHash: scopedConfiguration.memory.workspaceHash
  };
}

function sanitizeHealth(health) {
  const probes = health.probes && typeof health.probes === "object"
    ? Object.fromEntries(Object.entries({
      cli: ["available", "unavailable"],
      modelAccess: capabilityStatusValues,
      toolFreeResponse: capabilityStatusValues,
      workspaceRead: workspaceReadStatusValues,
      sandboxStartup: capabilityStatusValues,
      webRead: capabilityStatusValues
    })
      .filter(([key, statuses]) => statuses.includes(health.probes[key]))
      .map(([key]) => [key, health.probes[key]]))
    : {};
  const capabilityProbes = health.capabilityProbes && typeof health.capabilityProbes === "object"
    ? Object.fromEntries(Object.entries(health.capabilityProbes)
      .filter(([model, probe]) => /^[a-z][a-z0-9_-]{0,63}$/.test(model) && capabilityProbeSchema.safeParse(probe).success)
      .map(([model, probe]) => [model, capabilityProbeSchema.parse(probe)]))
    : {};
  const versionMatch = typeof health.version === "string" ? /\b[vV]?\d+(?:\.\d+){1,3}\b/.exec(health.version) : null;
  return {
    installed: health.installed === true,
    version: versionMatch ? versionMatch[0] : null,
    authValid: typeof health.authValid === "boolean" ? health.authValid : null,
    ...(Object.keys(probes).length > 0 ? { probes } : {}),
    ...(Object.keys(capabilityProbes).length > 0 ? { capabilityProbes } : {}),
    ...(health.error ? { error: "unavailable" } : {})
  };
}

function sanitizeRuntimeHealth(result) {
  return {
    services: result.services,
    circuits: result.circuits,
    costBudget: result.costBudget,
    adapters: Object.fromEntries(Object.entries(result.adapters).map(([id, entry]) => [id, {
      id: entry.id,
      capabilities: entry.capabilities,
      modePolicy: entry.modePolicy,
      configuredModels: entry.configuredModels,
      health: sanitizeHealth(entry.health)
    }]))
  };
}

export { isOrchestratorApprovalEnabled } from "../../services/orchestrator-approval.js";

export function createSubagentMcpServer({ runtime, configuration, trustedWorkspace, processCwdAtStartup = process.cwd(), enableOrchestratorApproval = false }) {
  const server = new McpServer({
    name: "subagent-bridge",
    version: packageVersion
  }, {
    instructions: "Frontend-neutral subagent bridge runtime için MCP frontend'i. Trusted workspace sunucu başlangıç context'i tarafından sağlanır. Paralel batch başlatıldığında get_parallel_batch ile durumu terminal duruma kadar sorgula ve kullanıcıya kısa, doğal durum güncellemeleri ver. Kullanıcı ayrı terminalde sürekli görünüm isterse batchId ile `npm run parallel:watch -- <batchId>` komutunu öner; bu salt-okunur watcher ikinci bridge süreci başlatmaz ve Ctrl+C batch'i iptal etmez. Yüzde çözümlenmiş task'lardan hesaplanır; unknown task tamamlanmış sayılmaz ve çalışan task içindeki model token ilerlemesi ölçülmez. Özel ASCII panel biçimi üretme."
  });
  const handlers = createMcpToolHandlers({ runtime, trustedWorkspace, caller: "codexDesktop", configuration });
  const workspaceIdentity = createWorkspaceIdentity(processCwdAtStartup, trustedWorkspace);

  server.registerResource(RULE_ATTESTATION_NAME, RULE_ATTESTATION_URI, {
    title: "Workspace kural attestation manifesti",
    description: "Kanonik workspace kural dosyalarının ham-byte SHA-256 manifestini redacted doğrulama gözlemi olarak döndürür; startup context veya model uyumu kanıtlamaz.",
    mimeType: RULE_ATTESTATION_MIME_TYPE
  }, async (uri) => ({
    contents: [{
      uri: uri.href,
      mimeType: RULE_ATTESTATION_MIME_TYPE,
      text: JSON.stringify(createRuleAttestation(trustedWorkspace))
    }]
  }));

  server.registerResource(WORKSPACE_IDENTITY_NAME, WORKSPACE_IDENTITY_URI, {
    title: "Workspace kimlik özeti",
    description: "Server başlangıcında yakalanan süreç cwd'si ile doğrulanmış kanonik trusted workspace için SHA-256 özetlerini döndürür. Hashler gizlilik garantisi veya kriptografik host attestation değildir ve başlangıç kurallarının alındığını kanıtlamaz.",
    mimeType: WORKSPACE_IDENTITY_MIME_TYPE
  }, async (uri) => ({
    contents: [{
      uri: uri.href,
      mimeType: WORKSPACE_IDENTITY_MIME_TYPE,
      text: JSON.stringify(workspaceIdentity)
    }]
  }));

  server.registerTool("check_persistent_memory", {
    title: "Kalıcı hafıza bağlantısını kontrol et",
    description: "Seçilen project/shared/legacy memory kapsamının durumunu, sınırlarını ve izinli yazma klasörlerini içerik veya mutlak yol göstermeden kontrol eder.",
    inputSchema: checkMemorySchema.shape,
    annotations: readOnlyAnnotations
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(checkMemorySchema, input);
    const scoped = bindMemoryScope(configuration, trustedWorkspace, parsed.scope);
    const result = memoryScopeResult(checkPersistentMemory(scoped), scoped);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("search_persistent_memory", {
    title: "Kalıcı hafızada ara",
    description: "Varsayılan project kapsamı veya açıkça seçilen yetkili shared/legacy kapsamındaki Markdown notlarını arar; secret içeriği engeller, injection şüphelilerini karantinaya alır ve güvenilmeyen sınırlı alıntılar döndürür.",
    inputSchema: searchMemorySchema.shape,
    annotations: readOnlyAnnotations
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(searchMemorySchema, input);
    const scoped = bindMemoryScope(configuration, trustedWorkspace, parsed.scope);
    const result = memoryScopeResult(searchPersistentMemory(scoped, parsed), scoped);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("read_persistent_memory", {
    title: "Kalıcı hafıza notunu oku",
    description: "Seçilen scope içindeki tek bir Markdown notunu boyut, yol, secret ve prompt injection sınırlarıyla güvenilmeyen içerik olarak okur.",
    inputSchema: readMemorySchema.shape,
    annotations: readOnlyAnnotations
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(readMemorySchema, input);
    const scoped = bindMemoryScope(configuration, trustedWorkspace, parsed.scope);
    const result = memoryScopeResult(readPersistentMemory(scoped, parsed), scoped);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("review_persistent_memory", {
    title: "Kalıcı hafızayı denetle",
    description: "Seçilen scope'u değiştirmeden taslak, süresi dolmuş, inceleme tarihi geçmiş, kaynağı eskimiş, düşük güvenli, geçersiz metadata veya konsolidasyon adaylarını raporlar.",
    inputSchema: reviewMemorySchema.shape,
    annotations: readOnlyAnnotations
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(reviewMemorySchema, input);
    const scoped = bindMemoryScope(configuration, trustedWorkspace, parsed.scope);
    const result = memoryScopeResult(reviewPersistentMemory(scoped), scoped);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("analyze_memory_write", {
    title: "Kalıcı hafıza yazımını analiz et",
    description: "Seçilen scope'u değiştirmeden yeni not için aynı gövdeli tekrarları ve aynı başlıklı olası çelişkileri bulur.",
    inputSchema: analyzeMemorySchema.shape,
    annotations: readOnlyAnnotations
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(analyzeMemorySchema, input);
    const scoped = bindMemoryScope(configuration, trustedWorkspace, parsed.scope);
    const result = memoryScopeResult(analyzePersistentMemoryWrite(scoped, parsed), scoped);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("store_persistent_memory", {
    title: "Kalıcı hafıza notunu sakla",
    description: "Ana orkestratörün değerlendirdiği notu yalnız açık proje kapsamındaki izinli Vault klasörüne yerel taslak olarak yazar; shared Vault'a doğrudan yazmaz.",
    inputSchema: storeMemorySchema.shape,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false
    }
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(storeMemorySchema, input);
    const scoped = bindMemoryScope(configuration, trustedWorkspace, "project");
    const result = memoryScopeResult(storePersistentMemory(scoped, { ...parsed, stage: "draft" }), scoped);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("promote_memory", {
    title: "Kalıcı hafıza taslağını yayınla",
    description: "Exact SHA-256 ile seçilen taslağı aynı scope'ta yayınlar veya tek bir seçilmiş legacy/proje notunu hedef scope'a kopyalar; kaynak not korunur.",
    inputSchema: promoteMemorySchema.shape,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false
    }
  }, safeMemory(async (input) => {
    const parsed = parseMemoryToolInput(promoteMemorySchema, input);
    if (parsed.scope === "shared" && parsed.targetScope !== "shared") throw new Error("Shared memory cannot be promoted into a project scope");
    const source = bindMemoryScope(configuration, trustedWorkspace, parsed.scope);
    const crossScopeCopy = parsed.scope === "legacy" || (parsed.scope === "project" && parsed.targetScope === "shared");
    const result = crossScopeCopy
      ? copyPersistentMemoryAcrossScopes(source, bindMemoryScope(configuration, trustedWorkspace, parsed.targetScope), parsed)
      : promotePersistentMemory(source, parsed);
    const scopedResult = memoryScopeResult(result, source);
    return { content: [{ type: "text", text: JSON.stringify(scopedResult, null, 2) }], structuredContent: scopedResult };
  }));

  server.registerTool("check_deepseek_subagent", {
    title: "DeepSeek subagent bağlantısını kontrol et",
    description: "Resmî DeepSeek API anahtar erişimini ve canonical deepseek-flash model kataloğu eşleşmesini secret değerlerini göstermeden kontrol eder.",
    inputSchema: {},
    annotations: readOnlyAnnotations
  }, safe(async () => {
    const health = await runtime.checkDeepSeek();
    const { executable, ...result } = health;
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("run_deepseek_subagent", {
    title: "DeepSeek Flash subagent çalıştır",
    description: "Resmî DeepSeek API üzerinden canonical deepseek-flash modelini salt-okunur modda çalıştırır. İstekler strict JSON ve Zod sonuç doğrulamasından, model kimliği kontrolünden ve ayrı 1 USD pilot admission sınırından geçer.",
    inputSchema: publicToolInputSchema(publicToolSchemas.runDeepSeek),
    annotations: executionAnnotations
  }, safe(handlers.runDeepSeek));

  server.registerTool("run_deepseek_edit_pilot", {
    title: "DeepSeek disposable edit pilotu çalıştır",
    description: "DeepSeek Flash'tan yapılandırılmış dosya içeriği ister, yalnız seçilmiş dosyalara path/secret doğrulamalı patch'i bridge-owned disposable workspace içinde yazar ve değişiklikleri ana workspace'e terfi ettirmeden raporlar.",
    inputSchema: publicToolInputSchema(publicToolSchemas.runDeepSeekEditPilot),
    annotations: executionAnnotations
  }, safe(handlers.runDeepSeekEditPilot));

  server.registerTool("check_antigravity_subagent", {
    title: "Antigravity subagent bağlantısını kontrol et",
    description: "Antigravity CLI, model/auth erişimi, sandbox başlangıcı ve workspace-read yeteneklerini redakte biçimde kontrol eder. Hesap kataloğunda bulunmayan veya emekli alias'lar normal çalıştırmada devre dışıdır; yalnızca bu açık capability-probe aracıyla teşhis edilebilir. probeModels ve probeCapabilities birlikte verilirse isteğe bağlı, seri capability probları çalıştırır; workspaceReadTarget trusted_workspace olduğunda host kontrollü kısa ömürlü sentinel dizini oluşturur.",
    inputSchema: antigravityProbeSchema,
    annotations: readOnlyAnnotations
  }, safeHealth(async (input) => {
    const health = await runtime.health(["antigravity"], {
      probeModels: input.probeModels,
      probeCapabilities: input.probeCapabilities,
      workspaceReadTarget: input.workspaceReadTarget,
      trustedWorkspace
    });
    const entry = health.adapters.antigravity;
    const result = {
      adapterId: entry.id,
      capabilities: entry.capabilities,
      modePolicy: entry.modePolicy,
      configuredModels: entry.configuredModels,
      health: sanitizeHealth(entry.health),
      modelAliases: ANTIGRAVITY_ACTIVE_MODEL_ALIASES,
      disabledModelAliases: [...ANTIGRAVITY_DISABLED_MODEL_ALIASES],
      schemaValid: true
    };
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("run_antigravity_subagent", {
    title: "Antigravity subagent çalıştır",
    description: "Antigravity CLI üzerinden açık model seçimiyle Gemini 4 Hydrogen High/Medium/Low/XHigh rotasına salt okunur görev devreder. Gerçek erişim CLI kataloğuna ve hesap kotasına bağlıdır; task-profile varsayılanları değişmez. check_antigravity_subagent model eşlemelerini ve isteğe bağlı canlı erişim kontrolünü sunar. İsteğe bağlı workspace izinli köklerle sınırlıdır. Host source-bundle reviewScope transport'u desteklenmez.",
    inputSchema: publicToolInputSchema(publicToolSchemas.runAntigravity),
    annotations: executionAnnotations
  }, safe(handlers.runAntigravity));

  if (configuration.orchestration?.acceptancePilots?.claudeSonnet?.enabled === true) {
    server.registerTool("run_claude_sonnet_acceptance_pilot", {
      title: "Claude Sonnet kabul pilotunu çalıştır",
      description: "Sabit, araçsız 6 × 7 kabul görevi için Claude Sonnet 4.6 modeline yalnız bir host adapter denemesi gönderir; workspace bağlamı, retry, carrier repair ve fallback kullanmaz. Antigravity CLI'nin dahili retry veya yardımcı inference davranışı ve parasal üst sınır garanti edilmez. Yalnız aktif runtime config'te açıkça etkinleştirildiğinde kaydedilir.",
      inputSchema: publicToolSchemas.runClaudeSonnetAcceptancePilot,
      annotations: externalReadOnlyExecutionAnnotations
    }, safe(handlers.runClaudeSonnetAcceptancePilot));
  }

  if (configuration.orchestration?.acceptancePilots?.codexProfileEdit?.enabled === true) {
    server.registerTool("run_codex_profile_edit_pilot", {
      title: "Codex disposable edit kabul pilotunu çalıştır",
      description: "Yalnız host içindeki sabit fixture dosyasını boş, geçici çalışma alanına kopyalayıp gpt-6.1-sol ile düzenleme önizlemesi üretir. promote:false, 60 saniye timeout, 65536 byte süreç stdout+stderr sınırı, tek adapter denemesi, sıfır runtime retry/repair/fallback ve kapalı ağ host tarafından uygulanır. Kaynak workspace'e entegrasyon veya genel dosya/shell yetkisi vermez. Codex CLI içindeki görünmeyen inference/faturalama sayısı garanti edilmez.",
      inputSchema: publicToolSchemas.runCodexProfileEditPilot,
      annotations: externalReadOnlyExecutionAnnotations
    }, safe(handlers.runCodexProfileEditPilot));
  }

  server.registerTool("run_claude_code_subagent", {
    title: "Claude Code subagent çalıştır",
    description: "Claude Code CLI üzerinden salt okunur veya düzenleme modunda görev devreder. Required source review için açık reviewScope gerekir; sonuç strict JSON review şeması ve host manifest path/line aralıklarıyla doğrulanır.",
    inputSchema: publicToolInputSchema(publicToolSchemas.runClaudeCode),
    annotations: executionAnnotations
  }, safe(handlers.runClaudeCode));

  server.registerTool("run_codex_subagent", {
    title: "OpenAI Codex subagent çalıştır",
    description: "OpenAI Codex CLI üzerinden salt okunur veya düzenleme modunda görev devreder. Required source review için açık reviewScope gerekir; sonuç strict JSON review şeması ve host manifest path/line aralıklarıyla doğrulanır.",
    inputSchema: publicToolInputSchema(publicToolSchemas.runCodex),
    annotations: executionAnnotations
  }, safe(handlers.runCodex));

  server.registerTool("run_task_profile", {
    title: "Görev profiliyle subagent çalıştır",
    description: "Açıkça seçilen görev profiline ait canonical provider ve modla çalışır; yalnız policy'de tanımlı read-only fallback hedeflerini kullanabilir. Required source review için açık reviewScope, strict JSON sonucu ve host manifestine göre doğrulanmış path/line atıfları gerekir.",
    inputSchema: publicToolInputSchema(publicToolSchemas.runProfile),
    annotations: executionAnnotations
  }, safe(handlers.runProfile));

  if (configuration.orchestration?.acceptancePilots?.p2PreparedEdit?.enabled === true) {
    server.registerTool("prepare_p2_acceptance_edit", {
      title: "P2 prepared edit",
      description: "Prepare the fixed P2 edit in a disposable workspace. Source changes require a separate approve_prepared_edit call.",
      inputSchema: publicToolInputSchema(publicToolSchemas.prepareP2AcceptanceEdit),
      annotations: executionAnnotations
    }, safe(handlers.prepareP2AcceptanceEdit));
  }

  server.registerTool("check_subagent_bridge", {
    title: "Subagent bridge runtime bağlantısını kontrol et",
    description: "Runtime servislerini ve tüm provider adapter health durumlarını doğrular. dailySpentUsd/monthlySpentUsd are compatibility aliases for observed-plus-estimated accounting totals, not provider invoices; costBudget.costAccounting.limitMode distinguishes advisory from admission-blocking behavior.",
    inputSchema: {},
    annotations: readOnlyAnnotations
  }, safeHealth(async () => {
    const result = sanitizeRuntimeHealth(await runtime.health());
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("check_workspace_lock", {
    title: "Workspace kilit durumunu kontrol et",
    description: "Yerel kuyruk ve süreçler arası disk kilitlerini workspace yolu veya owner kimliği göstermeden raporlar.",
    inputSchema: {},
    annotations: readOnlyAnnotations
  }, safe(async () => {
    const result = runtime.workspaceLockSnapshot();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
  }));

  server.registerTool("check_provider_capability", {
    title: "Sağlayıcı capability probe çalıştır",
    description: "Seçilen sağlayıcı ve model için opt-in, salt-okunur capability probu çalıştırır; probeWorkspaceRead=true ek bir sağlayıcı çağrısıyla yalnız trusted workspace altında host tarafından oluşturulmuş kısa ömürlü sentinel'i okumayı dener. Maliyet modele göre değişebilir; sonucu redacted live_observation metriği olarak kaydeder.",
    inputSchema: publicToolInputSchema(publicToolSchemas.checkProviderCapability),
    annotations: externalReadOnlyExecutionAnnotations
  }, safe(handlers.checkProviderCapability));

  if (enableOrchestratorApproval === true) {
    server.registerTool("approve_prepared_edit", {
      title: "Hazırlanmış edit değişikliğini onayla ve uygula",
      description: "Yalnız orkestratör oturumunda hazırlanmış, yüksek etkili edit değişikliğini sağlayıcıyı yeniden çalıştırmadan saklanan kesin içerikle uygular.",
      inputSchema: publicToolSchemas.approvePreparedEdit,
      annotations: executionAnnotations
    }, safe(handlers.approvePreparedEdit));
    server.registerTool("reject_prepared_edit", {
      title: "Hazırlanmış edit değişikliğini reddet",
      description: "Bekleyen edit onayını aynı trusted workspace bağlamında iptal edip saklanan değişikliği siler; sağlayıcı çağırmaz ve çalışma alanındaki dosyalara dokunmaz.",
      inputSchema: publicToolSchemas.rejectPreparedEdit,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
    }, safe(handlers.rejectPreparedEdit));
  }

  if (configuration.parallelBatch?.enabled === true) {
    server.registerTool("prepare_parallel_batch", {
      title: "Paralel batch planı hazırla",
      description: "Ana orkestratörün task DAG'ını doğrular; worker başlatmadan plan/hash, batch-local admission tahmini ve süreç çıktı sınırlarını gösterir. maxOutputBytes ham stdout+stderr toplam UTF-8 byte sınırıdır; JSONL/araç olaylarını da sayar, nihai cevap veya public özet sınırı değildir. Atlanırsa host süreç sınırı kullanılır. Kısa cevap talimatı süreç çıktısını sınırlamaz; output_limit sonrası scope/byte tanılarını inceleyip yeni plan için ayrı onay alın. Edit task'ları tek wave'dir. Plan gösterildikten sonra ayrı açık onayla start_parallel_batch çağrılmalıdır.",
      inputSchema: publicToolInputSchema(publicToolSchemas.prepareParallelBatch),
      annotations: executionAnnotations
    }, safe(handlers.prepareParallelBatch));
    server.registerTool("start_parallel_batch", {
      title: "Onaylanmış paralel batch'i başlat",
      description: "Yalnız kullanıcıya gösterilmiş değişmez plan hash'i ve ayrı kullanıcı onayından sonra tek kullanımlık planı tüketir; manifesti atomik kaydedip batchId ile hemen döner. Worker'lar arka planda çalışır. autoOpenTerminalDashboard opt-in ise session penceresinden bağımsız, Windows ekranının sağında küçük Windows Terminal penceresi açılır; aksi halde watcher komutu npm run parallel:watch -- <batchId> ile ikinci terminalde başlatılabilir.",
      inputSchema: publicToolInputSchema(publicToolSchemas.startParallelBatch),
      annotations: executionAnnotations
    }, safe(handlers.startParallelBatch));
    server.registerTool("get_parallel_batch", {
      title: "Paralel batch durumunu sorgula",
      description: "Batch durumu, çözümlenmiş task'lardan hesaplanan ilerleme yüzdesi, per-task statü, batch-local admission bütçesi ve blocked batch'ler için yalnız güvenli blockedReason ile doğrulama aşaması, hata sınıfı, exit code ve byte sayısı gibi içeriksiz tanılama metadata'sı içeren sınırlı yapılandırılmış özet döndürür. Ham doğrulama çıktısı açıklanmaz. Task içi token ilerlemesi ölçülmez. Tam worker çıktısı yalnız get_parallel_task_detail ile alınır; admission tutarı sağlayıcı faturası değildir.",
      inputSchema: publicToolInputSchema(publicToolSchemas.getParallelBatch),
      annotations: readOnlyAnnotations
    }, safe(handlers.getParallelBatch));
    server.registerTool("get_parallel_task_detail", {
      title: "Paralel task ayrıntısını oku",
      description: "Yalnız aynı batch, task, caller ve trusted workspace yetkisiyle opak detail_ref artefaktının sınırlı sayfasını döndürür; taskId=integration birleşik edit diff önizlemesidir. Süresi dolan veya yetkisiz artefakt için fail-closed hata verir.",
      inputSchema: publicToolInputSchema(publicToolSchemas.getParallelTaskDetail),
      annotations: readOnlyAnnotations
    }, safe(handlers.getParallelTaskDetail));
    server.registerTool("cancel_parallel_batch", {
      title: "Paralel batch'i iptal et",
      description: "Açık iptal isteğini manifeste yazar, çalışan child execution'ları iptal eder; belirsiz child durumu unknown kalır ve otomatik tekrar veya entegrasyon yapılmaz.",
      inputSchema: publicToolInputSchema(publicToolSchemas.cancelParallelBatch),
      annotations: executionAnnotations
    }, safe(handlers.cancelParallelBatch));
    if (enableOrchestratorApproval === true) {
      server.registerTool("revalidate_parallel_integration", {
        title: "Paralel entegrasyon kaynağını yeniden doğrula",
        description: "Yalnız source_ref_changed nedeniyle eski onayı reddedilmiş edit batch payload'unu güncel, temiz ve özgün baseCommit'in devamı olan kaynak üzerinde sağlayıcı çağrısı ve kaynak dosyalarına uygulama yapmadan yeniden doğrular. Tüm Git ref'leri, hedef dosyaların tarihsel SHA-256/modu ve Git blob kimliği, dosya sahipliği ve host doğrulaması korunur. Başarı yeni kaynak bağına bağlı yeni approvalRef üretir; ayrıca kullanıcı entegrasyon onayı gerekir.",
        inputSchema: publicToolInputSchema(publicToolSchemas.revalidateParallelIntegration),
        annotations: executionAnnotations
      }, safe(handlers.revalidateParallelIntegration));
      server.registerTool("approve_parallel_integration", {
        title: "Paralel entegrasyon diff'ini onayla ve uygula",
        description: "Yalnız edit batch'i ready_for_approval durumundayken, kaynak HEAD ve dosya durumu doğrulandıktan sonra saklanan birleşik diff'i atomik dosya promosyonuyla kaynak workspace'e uygular; Git commit veya push yapmaz.",
        inputSchema: publicToolInputSchema(publicToolSchemas.approveParallelIntegration),
        annotations: executionAnnotations
      }, safe(handlers.approveParallelIntegration));
      if (configuration.parallelBatch?.atomicIntegrationEnabled === true) {
        server.registerTool("apply_authorized_parallel_integration", {
          title: "Önceden incelenen paralel diff'i tek işlemde uygula",
          description: "Önceden görülen exact diff/payload, artefakt süresi ve açık HEAD, tüm-ref kümesi hash'i ve kaynak dosya durumları eşleşirse kalıcı tek-kullanımlık yetki kaydı oluşturup aynı kilit altında yeniden doğrular ve uygular. Her kaynak veya ref değişimi işlemi reddeder. Varsayılan olarak kapalıdır; approvalRef yetki değildir. Git commit veya push yapmaz.",
          inputSchema: publicToolInputSchema(publicToolSchemas.applyAuthorizedParallelIntegration),
          annotations: executionAnnotations
        }, safe(handlers.applyAuthorizedParallelIntegration));
      }
    }
  }

  return server;
}
