export type StorageType = 'media' | 'poster' | 'audio';

export interface StorageProvider {
  /** Upload blob to storage. Returns the public URL. Skips if already exists (dedup). */
  // 上传 blob 到存储，返回公共 URL。如果已存在则跳过（去重）。
  upload(hash: string, blob: Buffer, type: StorageType, mimeType?: string): Promise<string>;
  /** Check if a key already exists in storage. */
  // 检查存储中是否已存在指定键。
  exists(hash: string, type: StorageType): Promise<boolean>;
  /** Build the public download URL for a given hash. */
  // 为给定的哈希值构建公共下载 URL。
  getUrl(hash: string, type: StorageType): string;
  /** Batch check which hashes exist. Returns set of existing hashes. */
  // 批量检查哪些哈希值已存在，返回存在的哈希值集合。
  batchExists(hashes: string[], type: StorageType): Promise<Set<string>>;
}
