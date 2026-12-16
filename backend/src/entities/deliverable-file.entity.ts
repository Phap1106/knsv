import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Deal } from './deal.entity';

export interface DeliverableTechnicalMeta {
  width?: number;
  height?: number;
  format?: string;
  zipEntryCount?: number;
  zipFileCount?: number;
  zipEntries?: { name: string; sizeBytes: number }[];
  hasZeroByteEntry?: boolean;
  hasZeroByteFile?: boolean;
  isSuspiciousEmptyArchive?: boolean;
  verifiedNonEmpty: boolean;
}

@Entity('deliverable_files')
export class DeliverableFile {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ name: 'file_name', type: 'varchar', length: 255 })
  fileName: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 100 })
  mimeType: string;

  @Column({ name: 'file_size_bytes', type: 'int' })
  fileSizeBytes: number;

  @Column({ name: 'file_kind', type: 'varchar', length: 24 })
  fileKind: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'ARCHIVE';

  @Column({ name: 'preview_file_name', type: 'varchar', length: 255 })
  previewFileName: string;

  @Column({ name: 'crop_sample_file_name', type: 'varchar', length: 255, nullable: true })
  cropSampleFileName: string;

  @Column({ name: 'original_vault_key', type: 'varchar', length: 255 })
  originalVaultKey: string;

  @Column({ name: 'sha256_hash', type: 'varchar', length: 64 })
  sha256Hash: string;

  @Column({ name: 'technical_meta_json', type: 'simple-json', nullable: true })
  technicalMeta: DeliverableTechnicalMeta;

  @Column({ name: 'watermark_status', type: 'varchar', length: 20, default: 'READY' })
  watermarkStatus: 'PROCESSING' | 'READY' | 'FAILED';

  @Column({ name: 'auto_delete_at', type: 'datetime' })
  autoDeleteAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Deal, (deal) => deal.files, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deal_id' })
  deal: Deal;
}
