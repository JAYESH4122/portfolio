/** Address of a file in public/. A preview that is not served from the root sets the base first. */
export const asset = (path: string) => `${(globalThis as { assetBase?: string }).assetBase ?? ""}${path}`;
