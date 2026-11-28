import type { ImpactedModule, RepositoryScanEntry, WorkspaceScanSummary } from '../types';
import { scanTextForCryptoTerms } from './cryptoScanPatterns';

/** True only in browsers implementing the File System Access API (Chromium-based as of this writing). */
export function isWorkspaceScanSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

const EXCLUDED_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  'coverage',
  '.next',
  '.nuxt',
  '.turbo',
  '.cache',
  '.vite',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
  '.idea',
  '.vscode'
]);

const EXCLUDED_FILE_NAMES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']);

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'ico', 'webp', 'bmp', 'svg',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'mp3', 'wav', 'ogg', 'mp4', 'mov', 'avi',
  'zip', 'gz', 'tar', 'rar', '7z', 'tgz',
  'pdf', 'exe', 'dll', 'so', 'dylib', 'bin', 'wasm',
  'lock'
]);

const MAX_FILE_SIZE_BYTES = 300_000; // skip very large files to keep an in-browser scan responsive
const MAX_FILES_PER_SCAN = 5_000; // safety valve across the whole workspace
const MAX_DIRECTORY_DEPTH = 15;

interface ScanLimitState {
  filesScanned: number;
  limitsHit: boolean;
}

function hasExcludedExtension(fileName: string): boolean {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex === -1) return false;
  return BINARY_EXTENSIONS.has(fileName.slice(dotIndex + 1).toLowerCase());
}

interface DiscoveredRepo {
  name: string;
  path: string;
  handle: FileSystemDirectoryHandle;
}

/**
 * Phase 1: walk the selected folder looking only at directory names (no file
 * content reads) to find every directory that contains a ".git" entry.
 * Does not descend into excluded directories, so repos nested inside
 * node_modules (e.g. from a git-installed package) are not reported.
 */
async function discoverRepositories(
  root: FileSystemDirectoryHandle,
  limits: ScanLimitState
): Promise<DiscoveredRepo[]> {
  const repos: DiscoveredRepo[] = [];

  async function walk(dirHandle: FileSystemDirectoryHandle, relativePath: string, depth: number): Promise<void> {
    if (depth > MAX_DIRECTORY_DEPTH) {
      limits.limitsHit = true;
      return;
    }

    let containsGit = false;
    const subdirectories: { name: string; handle: FileSystemDirectoryHandle }[] = [];

    for await (const [name, handle] of dirHandle.entries()) {
      if (handle.kind !== 'directory') continue;
      if (name === '.git') {
        containsGit = true;
        continue;
      }
      if (EXCLUDED_DIR_NAMES.has(name)) continue;
      subdirectories.push({ name, handle: handle as FileSystemDirectoryHandle });
    }

    if (containsGit) {
      repos.push({ name: dirHandle.name, path: relativePath, handle: dirHandle });
    }

    for (const { name, handle } of subdirectories) {
      await walk(handle, relativePath ? `${relativePath}/${name}` : name, depth + 1);
    }
  }

  await walk(root, '', 0);
  return repos;
}

/**
 * Phase 2: within one discovered repository, read every non-excluded,
 * non-binary, size-capped file's text and scan it for cryptography
 * indicator terms.
 */
async function auditRepository(repo: DiscoveredRepo, limits: ScanLimitState): Promise<RepositoryScanEntry> {
  const impactedModules: ImpactedModule[] = [];
  let filesScanned = 0;

  async function walk(dirHandle: FileSystemDirectoryHandle, relativeFilePath: string, depth: number): Promise<void> {
    if (depth > MAX_DIRECTORY_DEPTH) {
      limits.limitsHit = true;
      return;
    }

    for await (const [name, handle] of dirHandle.entries()) {
      if (limits.filesScanned >= MAX_FILES_PER_SCAN) {
        limits.limitsHit = true;
        return;
      }

      const childPath = relativeFilePath ? `${relativeFilePath}/${name}` : name;

      if (handle.kind === 'directory') {
        if (EXCLUDED_DIR_NAMES.has(name)) continue;
        await walk(handle as FileSystemDirectoryHandle, childPath, depth + 1);
        continue;
      }

      if (EXCLUDED_FILE_NAMES.has(name) || hasExcludedExtension(name)) continue;

      const fileHandle = handle as FileSystemFileHandle;
      const file = await fileHandle.getFile();
      if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) continue;

      let text: string;
      try {
        text = await file.text();
      } catch {
        continue; // unreadable (e.g. not valid text) — skip rather than fail the whole scan
      }

      filesScanned += 1;
      limits.filesScanned += 1;

      const matches = scanTextForCryptoTerms(text);
      if (matches.length > 0) {
        impactedModules.push({ filePath: childPath, matches });
      }
    }
  }

  await walk(repo.handle, '', 0);

  const itemsFoundCount = impactedModules.reduce((sum, m) => sum + m.matches.length, 0);

  return {
    repoName: repo.name,
    repoPath: repo.path,
    filesScanned,
    itemsFoundCount,
    impactedModules
  };
}

export async function scanWorkspace(
  root: FileSystemDirectoryHandle,
  onProgress?: (message: string) => void
): Promise<WorkspaceScanSummary> {
  const limits: ScanLimitState = { filesScanned: 0, limitsHit: false };

  onProgress?.('Discovering Git repositories…');
  const discovered = await discoverRepositories(root, limits);

  const repositories: RepositoryScanEntry[] = [];
  for (const repo of discovered) {
    onProgress?.(`Auditing ${repo.path || repo.name} (${repositories.length + 1} of ${discovered.length})…`);
    repositories.push(await auditRepository(repo, limits));
  }

  const repositoriesWithCryptoUsage = repositories.filter((r) => r.itemsFoundCount > 0).length;

  return {
    scannedAt: new Date().toISOString(),
    rootFolderName: root.name,
    repositoriesFound: repositories.length,
    repositoriesWithCryptoUsage,
    repositoriesWithoutCryptoUsage: repositories.length - repositoriesWithCryptoUsage,
    totalImpactedModules: repositories.reduce((sum, r) => sum + r.impactedModules.length, 0),
    totalItemsFound: repositories.reduce((sum, r) => sum + r.itemsFoundCount, 0),
    repositories,
    limitsHit: limits.limitsHit
  };
}
