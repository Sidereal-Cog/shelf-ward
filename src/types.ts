export interface BlockedAuthor {
  id: string;
  name: string;
}

export interface StorageData {
  blockedAuthors: BlockedAuthor[];
}
