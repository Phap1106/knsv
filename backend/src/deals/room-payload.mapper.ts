import { DeliverableFile } from '../entities/deliverable-file.entity';
import { ScopeRequest } from '../entities/scope-request.entity';

export function serializeRoomDeliverableFiles(
  files: DeliverableFile[],
  includeDownloadFlag?: boolean,
  isUnlocked?: boolean,
) {
  return files.map((f) => ({
    id: f.id,
    fileName: f.fileName,
    mimeType: f.mimeType,
    fileSizeBytes: f.fileSizeBytes,
    fileKind: f.fileKind,
    sha256Hash: f.sha256Hash,
    previewUrl: `/api/public/previews/${f.previewFileName}`,
    cropSampleUrl: f.cropSampleFileName
      ? `/api/public/previews/${f.cropSampleFileName}`
      : null,
    technicalMeta: f.technicalMeta || null,
    createdAt: f.createdAt,
    ...(includeDownloadFlag ? { canDownloadOriginal: Boolean(isUnlocked) } : {}),
  }));
}

export function serializeRoomTaskItem(sr: ScopeRequest) {
  return {
    id: sr.id,
    addonToken: sr.addonToken,
    createdByRole: sr.createdByRole || 'OWNER',
    creationMode: sr.creationMode || 'AI_ASSISTED',
    clientMessage: sr.clientMessage,
    aiVerdict: sr.aiVerdict,
    aiReason: sr.aiReason,
    requestedItemSummary: sr.requestedItemSummary,
    addedDeliverable: sr.addedDeliverable || sr.requestedItemSummary,
    suggestedFee: sr.suggestedFee || 0,
    addedDeadlineDays: sr.addedDeadlineDays || 0,
    addedFreeRevisions: sr.addedFreeRevisions || 0,
    addonStatus: sr.addonStatus,
    approvedContractVersion: sr.approvedContractVersion || null,
    approvedAt: sr.approvedAt,
    createdAt: sr.createdAt,
  };
}

export function serializeApprovedAddons(allTasks: ScopeRequest[]) {
  return allTasks
    .filter((t) => t.addonStatus === 'APPROVED')
    .reverse()
    .map((a) => ({
      id: a.id,
      summary: a.requestedItemSummary,
      addedDeliverable: a.addedDeliverable,
      fee: a.suggestedFee,
      addedDeadlineDays: a.addedDeadlineDays || 0,
      addedFreeRevisions: a.addedFreeRevisions || 0,
      approvedContractVersion: a.approvedContractVersion || null,
      approvedAt: a.approvedAt,
    }));
}
