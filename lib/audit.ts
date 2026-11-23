import type { Db, ObjectId } from 'mongodb'
import type { AuditLogDoc } from '@/lib/domain'

export async function logAudit(
  db: Db,
  entry: {
    by: string
    action: AuditLogDoc['action']
    entity: AuditLogDoc['entity']
    entityId: ObjectId
    fields?: string[]
  }
) {
  await db.collection('audit_logs').insertOne({ ...entry, at: new Date() })
}
