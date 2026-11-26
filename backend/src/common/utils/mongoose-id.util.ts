import { Schema } from 'mongoose';

export function applyPublicIdTransform(schema: Schema): void {
  const transform = (_doc: unknown, ret: Record<string, unknown>): Record<string, unknown> => {
    if (ret._id !== undefined && ret._id !== null) {
      ret.id = String(ret._id);
      delete ret._id;
    }
    delete ret.__v;
    return ret;
  };

  schema.set('toJSON', { virtuals: true, transform });
  schema.set('toObject', { virtuals: true, transform });
}
