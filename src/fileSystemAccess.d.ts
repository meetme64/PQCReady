/**
 * Minimal ambient typing for the parts of the File System Access API that
 * TypeScript's bundled DOM lib does not yet declare (showDirectoryPicker and
 * its options). The handle interfaces themselves (FileSystemHandle,
 * FileSystemDirectoryHandle, FileSystemFileHandle) already ship in
 * lib.dom.d.ts / lib.dom.asynciterable.d.ts and are not redeclared here.
 *
 * This API is only available in Chromium-based browsers (Chrome, Edge,
 * Opera) as of this writing — see workspaceScanner.ts's
 * isWorkspaceScanSupported() for the runtime feature check this typing
 * supports.
 */
interface DirectoryPickerOptions {
  id?: string;
  mode?: 'read' | 'readwrite';
  startIn?: FileSystemHandle | string;
}

interface Window {
  showDirectoryPicker?(options?: DirectoryPickerOptions): Promise<FileSystemDirectoryHandle>;
}
