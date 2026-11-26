import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { applyPublicIdTransform } from '@common/utils/mongoose-id.util';

export type FileMetadataDocument = HydratedDocument<FileMetadata>;

@Schema({ collection: 'file_metadata', timestamps: true })
export class FileMetadata {
  @Prop({ required: true, unique: true })
  key!: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerUserId!: Types.ObjectId;

  @Prop({ required: true })
  folder!: string;

  @Prop({ required: true })
  contentType!: string;

  @Prop({ required: true })
  size!: number;

  @Prop({ required: true })
  originalName!: string;

  @Prop({ default: false })
  isPii!: boolean;

  @Prop({ default: false })
  isRecording!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export const FileMetadataSchema = SchemaFactory.createForClass(FileMetadata);
FileMetadataSchema.index({ ownerUserId: 1, createdAt: -1 });
applyPublicIdTransform(FileMetadataSchema);
