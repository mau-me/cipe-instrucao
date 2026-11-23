import type { Db, ObjectId } from 'mongodb'
import type { AuditLogDoc } from '@/lib/domain'

export async function logAudit(
  db: Db,
  entry: {
    by: string
    action: AuditLogDoc['action']
    entity: AuditLogDoc['entity']
    entityId: ObjectId | string
    fields?: string[]
  }
) {
  await db.collection('audit_logs').insertOne({ ...entry, at: new Date() })
}

export async function logAuditMany(
  db: Db,
  entries: {
    by: string
    action: AuditLogDoc['action']
    entity: AuditLogDoc['entity']
    entityId: ObjectId | string
    fields?: string[]
  }[]
) {
  if (entries.length === 0) return
  const at = new Date()
  await db.collection('audit_logs').insertMany(entries.map((entry) => ({ ...entry, at })))
}
