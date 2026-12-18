import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ReceiptForensicVerdict =
  | 'CLEAN_OR_NONE'
  | 'TYPO_MISSING_CODE'
  | 'AMOUNT_OR_ACCOUNT_MISMATCH'
  | 'UNCONFIRMED_OTP_SCREEN'
  | 'SUSPECTED_FAKE_RECEIPT';

export type PaymentReconciliationStatus =
  | 'POLLING'
  | 'MATCHED_AUTO_UNLOCKED'
  | 'VERIFIED_OWNER_UNLOCKED'
  | 'INTERBANK_DELAY_GRACE'
  | 'REJECTED_FAKE_OR_INVALID'
  | 'MANUAL_SLA_BREACHED';

@Entity('payment_claims')
export class PaymentClaim {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ name: 'deal_id', type: 'varchar', length: 36 })
  dealId: string;

  @Column({ name: 'participant_key', type: 'varchar', length: 64 })
  participantKey: string;

  @Column({ name: 'reporter_name', type: 'varchar', length: 120 })
  reporterName: string;

  @Column({ name: 'claimed_amount', type: 'int' })
  claimedAmount: number;

  @Column({ name: 'bank_ref_code', type: 'varchar', length: 80, nullable: true })
  bankRefCode: string | null;

  @Column({ name: 'sender_bank_name', type: 'varchar', length: 80, nullable: true })
  senderBankName: string | null;

  @Column({ name: 'transfer_note_raw', type: 'varchar', length: 255, nullable: true })
  transferNoteRaw: string | null;

  @Column({ name: 'receipt_file_name', type: 'varchar', length: 255, nullable: true })
  receiptFileName: string | null;

  @Column({ name: 'receipt_sha256', type: 'varchar', length: 64, nullable: true })
  receiptSha256: string | null;

  @Column({
    name: 'forensic_verdict',
    type: 'varchar',
    length: 36,
    default: 'CLEAN_OR_NONE',
  })
  forensicVerdict: ReceiptForensicVerdict;

  @Column({ name: 'forensic_summary', type: 'text', nullable: true })
  forensicSummary: string | null;

  @Column({
    name: 'reconciliation_status',
    type: 'varchar',
    length: 36,
    default: 'POLLING',
  })
  reconciliationStatus: PaymentReconciliationStatus;

  @Column({ name: 'poll_attempts', type: 'int', default: 0 })
  pollAttempts: number;

  @Column({ name: 'next_poll_at', type: 'datetime', nullable: true })
  nextPollAt: Date | null;

  @Column({ name: 'sla_deadline_at', type: 'datetime' })
  slaDeadlineAt: Date;

  @Column({ name: 'sla_penalty_applied', type: 'boolean', default: false })
  slaPenaltyApplied: boolean;

  @Column({ name: 'matched_gateway_tx_id', type: 'varchar', length: 120, nullable: true })
  matchedGatewayTxId: string | null;

  @Column({ name: 'resolved_at', type: 'datetime', nullable: true })
  resolvedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
