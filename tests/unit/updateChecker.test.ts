import { describe, it, expect, vi } from 'vitest';
import { compareVersions, performUpdate } from '../../src/utils/updateChecker';
import type { FileSystemFileHandleLike } from '../../src/persistence/fileIo';
import { sampleDocument } from '../../src/utils/sample';

const doc = sampleDocument();
const TEMPLATE = '<html><body><div id="root"></div></body></html>';

describe('compareVersions', () => {
  it('orders dotted versions numerically, not lexically', () => {
    expect(compareVersions('2.16.0', '2.9.0')).toBeGreaterThan(0);
    expect(compareVersions('2.9.0', '2.16.0')).toBeLessThan(0);
    expect(compareVersions('2.16.0', '2.16.0')).toBe(0);
  });

  it('treats a missing segment as zero', () => {
    expect(compareVersions('2.16', '2.16.0')).toBe(0);
    expect(compareVersions('2.16.1', '2.16')).toBeGreaterThan(0);
  });
});

describe('performUpdate', () => {
  const base = () => ({
    fetchTemplate: vi.fn(async (_url?: string, _tag?: string) => TEMPLATE as string | null),
    writeHandle: vi.fn(async (_h: FileSystemFileHandleLike, _html: string) => true),
    verifyWrite: vi.fn(async (_h: FileSystemFileHandleLike) => true),
    reload: vi.fn(),
    download: vi.fn((_name: string, _content: string, _mime?: string) => {}),
    buildBackupHtml: () => '<html>backup</html>',
  });

  it('rewrites the open file and reloads when a writable handle exists', async () => {
    const deps = { ...base(), getHandle: () => ({}) as unknown as FileSystemFileHandleLike };
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);

    expect(result).toEqual({ ok: true, mode: 'live-swap' });
    expect(deps.writeHandle).toHaveBeenCalledOnce();
    expect(deps.reload).toHaveBeenCalledOnce();
    // The plan must travel into the new build, or updating loses the document.
    expect(deps.writeHandle.mock.calls[0][1]).toContain('powerplanner-data');
    expect(deps.writeHandle.mock.calls[0][1]).toContain(doc.title);
  });

  /**
   * SRS-PERS-025. A failed in-place write and "there was no file to write to"
   * both fell through to the download branch and returned the SAME value, so
   * the dialog printed "the one you have now is untouched" over a file it had
   * just tried to overwrite — and over a backup already in the downloads
   * folder, leaving two files and one explanation.
   *
   * Observed red on 0801c19: both calls returned { ok: true, mode: 'download' }.
   */
  it('a failed in-place write is distinguishable from never having a file', async () => {
    const noFile = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, {
      ...base(),
      getHandle: () => null,
    });
    const failedWrite = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, {
      ...base(),
      getHandle: () => ({}) as unknown as FileSystemFileHandleLike,
      writeHandle: vi.fn(async () => false),
    });

    expect(noFile).toEqual({ ok: true, mode: 'download' });
    expect(failedWrite).not.toEqual(noFile);
  });

  it('settles write permission BEFORE fetching, while the click is still live', async () => {
    const order: string[] = [];
    const deps = {
      ...base(),
      getHandle: () => ({}) as unknown as FileSystemFileHandleLike,
      verifyWrite: vi.fn(async (_h: FileSystemFileHandleLike) => { order.push('verify'); return true; }),
      fetchTemplate: vi.fn(async (_url?: string, _tag?: string) => { order.push('fetch'); return TEMPLATE as string | null; }),
    };
    await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);
    expect(order).toEqual(['verify', 'fetch']);
  });

  it('backs the file up before overwriting it', async () => {
    const deps = { ...base(), getHandle: () => ({}) as unknown as FileSystemFileHandleLike };
    await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);
    expect(deps.download).toHaveBeenCalledOnce();
    expect(deps.download.mock.calls[0][0]).toContain('backup');
  });

  it('downloads instead when there is no handle, and does NOT also download a backup', async () => {
    const deps = { ...base(), getHandle: () => null };
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);

    expect(result).toEqual({ ok: true, mode: 'download' });
    // Exactly one: browsers block a second programmatic download from one
    // gesture, and the file on disk is untouched, so it IS the backup.
    expect(deps.download).toHaveBeenCalledOnce();
    expect(deps.download.mock.calls[0][0]).toContain('v2.17.0');
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('downloads when the handle is there but permission is refused', async () => {
    const deps = { ...base(), getHandle: () => ({}) as unknown as FileSystemFileHandleLike, verifyWrite: vi.fn(async (_h: FileSystemFileHandleLike) => false) };
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);
    expect(result).toEqual({ ok: true, mode: 'download' });
    expect(deps.writeHandle).not.toHaveBeenCalled();
  });

  it('falls back to downloading when the in-place write fails', async () => {
    const deps = {
      ...base(),
      getHandle: () => ({}) as unknown as FileSystemFileHandleLike,
      writeHandle: vi.fn(async (_h: FileSystemFileHandleLike, _html: string) => false),
    };
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);
    // And it SAYS the rewrite was attempted, so the dialog cannot claim the
    // file you have now is untouched.
    expect(result).toEqual({ ok: true, mode: 'download', inPlaceFailed: true });
    expect(deps.reload).not.toHaveBeenCalled();
  });

  it('reports failure, and writes nothing, when the build cannot be fetched', async () => {
    const deps = { ...base(), getHandle: () => ({}) as unknown as FileSystemFileHandleLike, fetchTemplate: vi.fn(async (_url?: string, _tag?: string) => null as string | null) };
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);
    expect(result).toEqual({ ok: false });
    expect(deps.writeHandle).not.toHaveBeenCalled();
    expect(deps.download).not.toHaveBeenCalled();
  });

  it('pins the fetch to the release tag, never to main', async () => {
    const deps = { ...base(), getHandle: () => null };
    await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, deps);
    expect(deps.fetchTemplate).toHaveBeenCalledWith(undefined, 'v2.17.0');
  });
});

/**
 * SRS-PERS-042. Owner, 2026-12-14: PowerRoadmap's update had no reload where
 * PowerScroll's had one. A plan opened by double-click is bound to no file, so
 * the update downloaded a copy and left the tab as it was.
 */
describe('performUpdate with no HTML file bound', () => {
  const fileHandle = (name: string) => ({ name }) as unknown as FileSystemFileHandleLike;
  const fromDisk = { protocol: 'file:', pathname: '/C:/Users/me/Desktop/My%20plan.html' };
  const deps = (pickResult: FileSystemFileHandleLike | 'cancelled' | null, bound: FileSystemFileHandleLike | null = null) => ({
    fetchTemplate: vi.fn(async (_url?: string, _tag?: string) => TEMPLATE as string | null),
    writeHandle: vi.fn(async (_h: FileSystemFileHandleLike, _html: string) => true),
    verifyWrite: vi.fn(async (_h: FileSystemFileHandleLike) => true),
    reload: vi.fn(),
    download: vi.fn((_name: string, _content: string, _mime?: string) => {}),
    buildBackupHtml: () => '<html>backup</html>',
    getHandle: () => bound,
    pickFile: vi.fn(async (_suggested: string) => pickResult),
    adoptFile: vi.fn((_h: FileSystemFileHandleLike) => {}),
    location: fromDisk,
  });

  it('asks for the file, suggesting the page\'s own name, before fetching anything', async () => {
    const d = deps(fileHandle('My plan.html'));
    const order: string[] = [];
    d.pickFile.mockImplementation(async (_s: string) => { order.push('pick'); return fileHandle('My plan.html'); });
    d.fetchTemplate.mockImplementation(async () => { order.push('fetch'); return TEMPLATE; });
    await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, d);
    expect(d.pickFile).toHaveBeenCalledWith('My plan.html');
    expect(order).toEqual(['pick', 'fetch']);
  });

  it('rewrites the picked file, binds it and reloads when it is the page being shown', async () => {
    const d = deps(fileHandle('My plan.html'));
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, d);
    expect(result).toEqual({ ok: true, mode: 'live-swap' });
    expect(d.writeHandle).toHaveBeenCalledOnce();
    expect(d.writeHandle.mock.calls[0][1]).toContain(doc.title);
    expect(d.adoptFile).toHaveBeenCalledOnce();
    expect(d.reload).toHaveBeenCalledOnce();
  });

  it('writes and names another file without reloading into the old build', async () => {
    const d = deps(fileHandle('elsewhere.html'));
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, d);
    expect(result).toEqual({ ok: true, mode: 'written-elsewhere', fileName: 'elsewhere.html' });
    expect(d.writeHandle).toHaveBeenCalledOnce();
    expect(d.reload).not.toHaveBeenCalled();
    expect(d.adoptFile).not.toHaveBeenCalled();
  });

  it('changes nothing and reports the cancel when the picker is closed', async () => {
    const d = deps('cancelled');
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, d);
    expect(result).toEqual({ ok: false, cancelled: true });
    expect(d.fetchTemplate).not.toHaveBeenCalled();
    expect(d.writeHandle).not.toHaveBeenCalled();
    expect(d.download).not.toHaveBeenCalled();
  });

  it('never writes the application into a bound .json file; it asks for an HTML file instead', async () => {
    const d = deps(fileHandle('My plan.html'), fileHandle('sprint.json'));
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, d);
    expect(result).toEqual({ ok: true, mode: 'live-swap' });
    expect(d.verifyWrite).not.toHaveBeenCalled();
    expect(d.writeHandle.mock.calls[0][0].name).toBe('My plan.html');
  });

  it('downloads, as before, when the browser has no file picker', async () => {
    const d = deps(null);
    const result = await performUpdate(doc, '2.16.0', '2.17.0', 'v2.17.0', undefined, d);
    expect(result).toEqual({ ok: true, mode: 'download' });
    expect(d.download).toHaveBeenCalledOnce();
    expect(d.reload).not.toHaveBeenCalled();
  });
});
