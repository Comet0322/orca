import type { AgentSessionOperationRow } from '../../../../shared/agent-session/lifecycle/operations/agent-session-operation-ledger'
import type { PersistedAgentSessionRecord } from '../../../../shared/agent-session/lifecycle/leases/agent-session-legacy-handoff-lease'
import {
  encodePersistedAgentSessionProviderHandle,
  isAgentSessionProviderHandle
} from '../../../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle-encoding'
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import {
  initializeJournalDomainDatabase,
  openJournalDomainDatabase
} from '../../../native-chat/agent-session-journal/database/journal-domain-database'
import type Database from '../../../sqlite/sync-database'
import { writeAgentSessionPastConversations } from './agent-session-past-conversation-rows'
import type { RetiredAgentSessionClaimKey } from './agent-session-store-state'

type PersistedTestAgentSessionStore = {
  /** Every record row as stored, including one this build cannot read. */
  records: Record<string, PersistedAgentSessionRecord>
  operations: Record<string, AgentSessionOperationRow>
  retiredClaimKeys: RetiredAgentSessionClaimKey[]
  /** Written as raw record rows; always empty on a read, where `records` holds every row. */
  unusableRecords: Record<string, { reason: string; raw: unknown }>
  /** Absent until the store first records a chat tab. */
  sessionTabs?: { tabId: string; sessionId: string }[]
}

/** A separate connection to the store's file, for seeding, read-back and injected failures. */
export async function withTestAgentSessionDatabase<T>(
  stateDirectory: string,
  read: (db: Database.Database) => T
): Promise<T> {
  const { db } = openJournalDomainDatabase(await initializeJournalDomainDatabase(stateDirectory))
  try {
    return read(db)
  } finally {
    db.close()
  }
}

function writePersisted(db: Database.Database, persisted: PersistedTestAgentSessionStore): void {
  db.exec('BEGIN IMMEDIATE')
  try {
    for (const table of [
      'agent_session_records',
      'agent_session_operations',
      'agent_session_retired_claim_keys',
      'agent_session_tabs',
      'agent_session_background',
      'agent_session_past_conversations'
    ]) {
      db.prepare(`DELETE FROM ${table}`).run()
    }
    // The chat store's own provenance of the original journal is not record-store state.
    db.prepare("DELETE FROM agent_session_store_meta WHERE key NOT LIKE 'journal.%'").run()
    const insertRecord = db.prepare(
      'INSERT OR REPLACE INTO agent_session_records (session_id, record_json) VALUES (?, ?)'
    )
    for (const [sessionId, { raw }] of Object.entries(persisted.unusableRecords)) {
      insertRecord.run(sessionId, JSON.stringify(raw ?? null))
    }
    for (const [sessionId, record] of Object.entries(persisted.records)) {
      const { pastConversations, ...row } = record
      insertRecord.run(sessionId, JSON.stringify(row))
      writeAgentSessionPastConversations(
        db,
        pastConversations ? [[sessionId, pastConversations]] : [],
        []
      )
    }
    for (const [key, row] of Object.entries(persisted.operations)) {
      db.prepare(
        'INSERT INTO agent_session_operations (operation_key, row_json) VALUES (?, ?)'
      ).run(key, JSON.stringify(row))
    }
    for (const { keyId, retiredAt } of persisted.retiredClaimKeys) {
      db.prepare(
        'INSERT INTO agent_session_retired_claim_keys (key_id, retired_at) VALUES (?, ?)'
      ).run(keyId, retiredAt)
    }
    if (persisted.sessionTabs) {
      persisted.sessionTabs.forEach(({ tabId, sessionId }, position) =>
        db
          .prepare('INSERT INTO agent_session_tabs (tab_id, session_id, position) VALUES (?, ?, ?)')
          .run(tabId, sessionId, position)
      )
      db.prepare(
        "INSERT INTO agent_session_store_meta (key, value) VALUES ('session_tabs_recorded', '1')"
      ).run()
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

/** Accept live fixtures or raw rows, whose handles already use persisted form. */
function storedTestAgentSessionRecord(
  record: AgentSessionRecord | PersistedAgentSessionRecord
): PersistedAgentSessionRecord {
  return {
    ...record,
    providerHandleChain: record.providerHandleChain.map((link) => ({
      ...link,
      handle: isAgentSessionProviderHandle(link.handle)
        ? encodePersistedAgentSessionProviderHandle(link.handle)
        : link.handle
    }))
  }
}

export async function seedTestAgentSessionRecordStore(
  stateDirectory: string,
  seed: {
    records: readonly (AgentSessionRecord | PersistedAgentSessionRecord)[]
    sessionTabs?: { tabId: string; sessionId: string }[]
  }
): Promise<void> {
  await withTestAgentSessionDatabase(stateDirectory, (db) =>
    writePersisted(db, {
      records: Object.fromEntries(
        seed.records.map((record) => [record.sessionId, storedTestAgentSessionRecord(record)])
      ),
      operations: {},
      retiredClaimKeys: [],
      unusableRecords: {},
      ...(seed.sessionTabs ? { sessionTabs: seed.sessionTabs } : {})
    })
  )
}
