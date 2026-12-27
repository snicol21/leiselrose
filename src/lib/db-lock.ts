import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'

type TransactionDb = {
  execute: (query: unknown) => Promise<unknown>
}

function transactionDb(payload: Payload, transactionID: number | string): TransactionDb | null {
  const session = payload.db.sessions?.[String(transactionID)]
  const db = session?.db as TransactionDb | undefined
  return db?.execute ? db : null
}

export async function withLockedRows<T>(
  payload: Payload,
  locks: Array<{ table: 'appointments' | 'nail_sets' | 'users'; id: number }>,
  fn: (req: Partial<PayloadRequest>) => Promise<T>,
): Promise<T> {
  const transactionID = await payload.db.beginTransaction()
  if (transactionID == null) {
    return fn({ payload })
  }

  const req = { payload, transactionID } as Partial<PayloadRequest>
  try {
    const db = transactionDb(payload, transactionID)
    if (db) {
      const unique = new Map<string, { table: 'appointments' | 'nail_sets' | 'users'; id: number }>()
      for (const lock of locks) {
        unique.set(`${lock.table}:${lock.id}`, lock)
      }
      for (const lock of unique.values()) {
        await db.execute(sql`SELECT "id" FROM ${sql.raw(`"${lock.table}"`)} WHERE "id" = ${lock.id} FOR UPDATE`)
      }
    }
    const result = await fn(req)
    await payload.db.commitTransaction(transactionID)
    return result
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    throw error
  }
}
