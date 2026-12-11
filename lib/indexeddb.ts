"use client";

import type { LLMModelConfig, LLMRoutingSettings, LLMStoreData } from "./llm-types";
import {
  createSeedLLMStore,
  normalizeLLMStoreData,
  resolveEffectiveRoutingMode,
} from "./llm-helpers";
import type {
  AgentMessage,
  AssessmentRecord,
  AuditEvent,
  DiagnosisCheckState,
  EvidenceRecord,
  KnowledgePoint,
  LearnerProfile,
  NotificationItem,
  StudyMaterial,
  TodayTask,
  TutorState,
  WorkspaceDatabase,
} from "./types";
import { createSeedDatabase } from "./workspace-seed";

const DB_NAME = "zhixueban_db";
const DB_VERSION = 2;

const STORES = {
  meta: "meta",
  todayTasks: "todayTasks",
  knowledgePoints: "knowledgePoints",
  evidence: "evidence",
  materials: "materials",
  assessmentHistory: "assessmentHistory",
  messages: "messages",
  notifications: "notifications",
  auditEvents: "auditEvents",
  llmModels: "llmModels",
} as const;

const WORKSPACE_STORES = [
  STORES.meta,
  STORES.todayTasks,
  STORES.knowledgePoints,
  STORES.evidence,
  STORES.materials,
  STORES.assessmentHistory,
  STORES.messages,
  STORES.notifications,
  STORES.auditEvents,
] as const;

const LLM_STORES = [STORES.meta, STORES.llmModels] as const;

interface MetaRecord<T = unknown> {
  key: string;
  value: T;
}

type OrderedRecord<T> = T & { _order: number };

let dbPromise: Promise<IDBDatabase> | null = null;
let workspaceWriteQueue: Promise<void> = Promise.resolve();
let llmWriteQueue: Promise<void> = Promise.resolve();

// In-memory fallback if IndexedDB is unavailable (e.g. SSR or restricted private mode)
let memoryWorkspaceFallback: WorkspaceDatabase | null = null;
let memoryLLMFallback: LLMStoreData | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: "key" });
      }
      const collectionStores = [
        STORES.todayTasks,
        STORES.knowledgePoints,
        STORES.evidence,
        STORES.materials,
        STORES.assessmentHistory,
        STORES.messages,
        STORES.notifications,
        STORES.auditEvents,
        STORES.llmModels,
      ];
      for (const storeName of collectionStores) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: "id" });
        }
      }

      // Clear legacy mock seed data when upgrading from v1
      if (event.oldVersion > 0 && event.oldVersion < 2 && tx) {
        for (const storeName of WORKSPACE_STORES) {
          if (db.objectStoreNames.contains(storeName)) {
            tx.objectStore(storeName).clear();
          }
        }
        if (db.objectStoreNames.contains(STORES.llmModels)) {
          tx.objectStore(STORES.llmModels).delete("llm-gateway-default");
        }
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("无法打开 IndexedDB 数据库"));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB 请求失败"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB 事务失败"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB 事务已中止"));
  });
}

function stripOrder<T>(records: OrderedRecord<T>[]): T[] {
  return [...records]
    .sort((a, b) => (a._order ?? 0) - (b._order ?? 0))
    .map((item) => {
      const copy = { ...item } as Record<string, unknown>;
      delete copy._order;
      return copy as T;
    });
}

function replaceCollection<T extends { id: string }>(
  store: IDBObjectStore,
  items: T[],
): void {
  store.clear();
  items.forEach((item, index) => {
    store.put({ ...item, _order: index });
  });
}

async function writeWorkspaceToIDB(
  idb: IDBDatabase,
  data: WorkspaceDatabase,
): Promise<void> {
  const tx = idb.transaction([...WORKSPACE_STORES], "readwrite");
  const meta = tx.objectStore(STORES.meta);

  meta.put({ key: "workspaceInitialized", value: true } satisfies MetaRecord<boolean>);
  meta.put({ key: "profile", value: data.profile } satisfies MetaRecord<LearnerProfile>);
  meta.put({ key: "tutor", value: data.tutor } satisfies MetaRecord<TutorState>);
  meta.put({
    key: "diagnosisCheck",
    value: data.diagnosisCheck,
  } satisfies MetaRecord<DiagnosisCheckState>);
  meta.put({
    key: "weeklyRhythm",
    value: data.weeklyRhythm,
  } satisfies MetaRecord<number[]>);

  replaceCollection(tx.objectStore(STORES.todayTasks), data.todayTasks);
  replaceCollection(tx.objectStore(STORES.knowledgePoints), data.knowledgePoints);
  replaceCollection(tx.objectStore(STORES.evidence), data.evidence);
  replaceCollection(tx.objectStore(STORES.materials), data.materials);
  replaceCollection(tx.objectStore(STORES.assessmentHistory), data.assessmentHistory);
  replaceCollection(tx.objectStore(STORES.messages), data.messages);
  replaceCollection(tx.objectStore(STORES.notifications), data.notifications);
  replaceCollection(tx.objectStore(STORES.auditEvents), data.auditEvents);

  await txDone(tx);
}

async function readWorkspaceRaw(idb: IDBDatabase): Promise<WorkspaceDatabase | null> {
  const tx = idb.transaction([...WORKSPACE_STORES], "readonly");
  const meta = tx.objectStore(STORES.meta);

  const initialized = await reqToPromise<MetaRecord<boolean> | undefined>(
    meta.get("workspaceInitialized"),
  );
  if (!initialized?.value) {
    return null;
  }

  const [
    profileRec,
    tutorRec,
    diagnosisRec,
    rhythmRec,
    todayTasks,
    knowledgePoints,
    evidence,
    materials,
    assessmentHistory,
    messages,
    notifications,
    auditEvents,
  ] = await Promise.all([
    reqToPromise<MetaRecord<LearnerProfile> | undefined>(meta.get("profile")),
    reqToPromise<MetaRecord<TutorState> | undefined>(meta.get("tutor")),
    reqToPromise<MetaRecord<DiagnosisCheckState> | undefined>(meta.get("diagnosisCheck")),
    reqToPromise<MetaRecord<number[]> | undefined>(meta.get("weeklyRhythm")),
    reqToPromise<OrderedRecord<TodayTask>[]>(tx.objectStore(STORES.todayTasks).getAll()),
    reqToPromise<OrderedRecord<KnowledgePoint>[]>(
      tx.objectStore(STORES.knowledgePoints).getAll(),
    ),
    reqToPromise<OrderedRecord<EvidenceRecord>[]>(
      tx.objectStore(STORES.evidence).getAll(),
    ),
    reqToPromise<OrderedRecord<StudyMaterial>[]>(
      tx.objectStore(STORES.materials).getAll(),
    ),
    reqToPromise<OrderedRecord<AssessmentRecord>[]>(
      tx.objectStore(STORES.assessmentHistory).getAll(),
    ),
    reqToPromise<OrderedRecord<AgentMessage>[]>(
      tx.objectStore(STORES.messages).getAll(),
    ),
    reqToPromise<OrderedRecord<NotificationItem>[]>(
      tx.objectStore(STORES.notifications).getAll(),
    ),
    reqToPromise<OrderedRecord<AuditEvent>[]>(
      tx.objectStore(STORES.auditEvents).getAll(),
    ),
  ]);

  if (!profileRec?.value || !tutorRec?.value || !diagnosisRec?.value || !rhythmRec?.value) {
    return null;
  }

  const cleanedNotifications = stripOrder(notifications).filter(
    (n) => (n.targetView as string) !== "plan",
  );

  return {
    profile: profileRec.value,
    tutor: tutorRec.value,
    diagnosisCheck: diagnosisRec.value,
    weeklyRhythm: rhythmRec.value,
    todayTasks: stripOrder(todayTasks),
    knowledgePoints: stripOrder(knowledgePoints),
    evidence: stripOrder(evidence),
    materials: stripOrder(materials),
    assessmentHistory: stripOrder(assessmentHistory),
    messages: stripOrder(messages),
    notifications: cleanedNotifications,
    auditEvents: stripOrder(auditEvents),
  };
}

export async function readWorkspaceDb(): Promise<WorkspaceDatabase> {
  if (!isIndexedDBAvailable()) {
    if (!memoryWorkspaceFallback) {
      memoryWorkspaceFallback = createSeedDatabase();
    }
    return structuredClone(memoryWorkspaceFallback);
  }

  try {
    const idb = await openDatabase();
    const existing = await readWorkspaceRaw(idb);
    if (existing) {
      return existing;
    }

    const seed = createSeedDatabase();
    await writeWorkspaceToIDB(idb, seed);
    return structuredClone(seed);
  } catch {
    if (!memoryWorkspaceFallback) {
      memoryWorkspaceFallback = createSeedDatabase();
    }
    return structuredClone(memoryWorkspaceFallback);
  }
}

export async function mutateWorkspaceDb<T>(
  mutator: (draft: WorkspaceDatabase) => T | Promise<T>,
): Promise<{ db: WorkspaceDatabase; result: T }> {
  let output!: { db: WorkspaceDatabase; result: T };

  const task = workspaceWriteQueue.then(async () => {
    const draft = await readWorkspaceDb();
    const result = await mutator(draft);

    if (!isIndexedDBAvailable()) {
      memoryWorkspaceFallback = structuredClone(draft);
    } else {
      try {
        const idb = await openDatabase();
        await writeWorkspaceToIDB(idb, draft);
      } catch {
        memoryWorkspaceFallback = structuredClone(draft);
      }
    }

    output = { db: structuredClone(draft), result };
  });

  workspaceWriteQueue = task.catch(() => undefined);
  await task;
  return output;
}

export async function resetWorkspaceDb(): Promise<WorkspaceDatabase> {
  const { db } = await mutateWorkspaceDb((draft) => {
    const seed = createSeedDatabase();
    Object.assign(draft, seed);
  });
  return db;
}

async function writeLLMStoreToIDB(
  idb: IDBDatabase,
  data: LLMStoreData,
): Promise<void> {
  const tx = idb.transaction([...LLM_STORES], "readwrite");
  const meta = tx.objectStore(STORES.meta);

  meta.put({ key: "llmInitialized", value: true } satisfies MetaRecord<boolean>);
  meta.put({
    key: "llmSettings",
    value: data.settings,
  } satisfies MetaRecord<LLMRoutingSettings>);

  replaceCollection(tx.objectStore(STORES.llmModels), data.models);
  await txDone(tx);
}

async function readLLMStoreRaw(idb: IDBDatabase): Promise<LLMStoreData | null> {
  const tx = idb.transaction([...LLM_STORES], "readonly");
  const meta = tx.objectStore(STORES.meta);

  const initialized = await reqToPromise<MetaRecord<boolean> | undefined>(
    meta.get("llmInitialized"),
  );
  if (!initialized?.value) {
    return null;
  }

  const [settingsRec, models] = await Promise.all([
    reqToPromise<MetaRecord<LLMRoutingSettings> | undefined>(meta.get("llmSettings")),
    reqToPromise<OrderedRecord<LLMModelConfig>[]>(
      tx.objectStore(STORES.llmModels).getAll(),
    ),
  ]);

  if (!settingsRec?.value) {
    return null;
  }

  return {
    settings: settingsRec.value,
    models: stripOrder(models),
  };
}

export async function readLLMStoreDb(): Promise<LLMStoreData> {
  if (!isIndexedDBAvailable()) {
    if (!memoryLLMFallback) {
      memoryLLMFallback = createSeedLLMStore();
    }
    return structuredClone(memoryLLMFallback);
  }

  try {
    const idb = await openDatabase();
    const existing = await readLLMStoreRaw(idb);
    if (existing) {
      return normalizeLLMStoreData(existing);
    }

    const seed = createSeedLLMStore();
    await writeLLMStoreToIDB(idb, seed);
    return structuredClone(seed);
  } catch {
    if (!memoryLLMFallback) {
      memoryLLMFallback = createSeedLLMStore();
    }
    return structuredClone(memoryLLMFallback);
  }
}

export async function mutateLLMStoreDb<T>(
  mutator: (draft: LLMStoreData) => T | Promise<T>,
): Promise<{ data: LLMStoreData; result: T }> {
  let output!: { data: LLMStoreData; result: T };

  const task = llmWriteQueue.then(async () => {
    const draft = await readLLMStoreDb();
    const result = await mutator(draft);
    draft.settings.mode = resolveEffectiveRoutingMode(draft);

    if (!isIndexedDBAvailable()) {
      memoryLLMFallback = structuredClone(draft);
    } else {
      try {
        const idb = await openDatabase();
        await writeLLMStoreToIDB(idb, draft);
      } catch {
        memoryLLMFallback = structuredClone(draft);
      }
    }

    output = { data: structuredClone(draft), result };
  });

  llmWriteQueue = task.catch(() => undefined);
  await task;
  return output;
}
