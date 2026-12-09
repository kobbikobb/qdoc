export const STORAGE_KEY = "qdoc:doc";

export const DEFAULT_DOC = `# Q1 goals

- [ ] Hello, qdoc
`;

export function loadDoc(storage: Storage = localStorage): string {
  return storage.getItem(STORAGE_KEY) ?? DEFAULT_DOC;
}

export function saveDoc(doc: string, storage: Storage = localStorage): void {
  storage.setItem(STORAGE_KEY, doc);
}
