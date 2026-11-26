import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';
import {
  buildPaginatedResult,
  PaginatedResult,
  PaginationQuery,
  parsePagination,
} from '@common/utils/pagination.util';

export interface CreateAuditLogInput {
  userId?: string | null;
  role?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress?: string | null;
  requestId?: string | null;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>,
  ) {}

  async log(input: CreateAuditLogInput, session?: ClientSession): Promise<AuditLogDocument> {
    const doc = {
      userId: input.userId ? new Types.ObjectId(input.userId) : null,
      role: input.role ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestId ?? null,
      oldValue: input.oldValue ?? null,
      newValue: input.newValue ?? null,
    };

    if (session) {
      const [created] = await this.auditModel.create([doc], { session });
      return created;
    }
    return this.auditModel.create(doc);
  }

  async findAll(query: PaginationQuery): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, skip, sort, q } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (q) {
      filter.$or = [
        { action: { $regex: q, $options: 'i' } },
        { entityType: { $regex: q, $options: 'i' } },
        { entityId: { $regex: q, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.auditModel.find(filter).sort(sort).skip(skip).limit(limit).exec(),
      this.auditModel.countDocuments(filter).exec(),
    ]);

    return buildPaginatedResult(
      items.map((item) => item.toJSON() as Record<string, unknown>),
      total,
      page,
      limit,
    );
  }
}
