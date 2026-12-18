import { describe, it, expect, vi } from 'vitest';
import { createDriveClient } from '../../src/data/driveClient.js';
import { FOLDER_MIME_TYPE } from '../../src/domain/media.js';

function mockDrive(pages, content = Buffer.from('abc')) {
  const list = vi.fn(async (params) => {
    const index = params.pageToken ? Number(params.pageToken) : 0;
    const next = index + 1 < pages.length ? String(index + 1) : undefined;
    return { data: { files: pages[index], nextPageToken: next } };
  });
  const get = vi.fn(async () => ({ data: content.buffer.slice(content.byteOffset, content.byteOffset + content.length) }));
  return { files: { list, get } };
}

describe('driveClient', () => {
  it('lists all pages with the parent query and returns metadata only', async () => {
    const drive = mockDrive([
      [{ id: 'a', name: 'a.jpg', mimeType: 'image/jpeg', size: '120' }],
      [{ id: 'b', name: 'sub', mimeType: FOLDER_MIME_TYPE }],
    ]);
    const client = createDriveClient({ drive });
    const files = await client.listFiles('folder_ID-1');

    expect(files).toEqual([
      { id: 'a', name: 'a.jpg', mimeType: 'image/jpeg', size: 120 },
      { id: 'b', name: 'sub', mimeType: FOLDER_MIME_TYPE, size: undefined },
    ]);
    expect(drive.files.list).toHaveBeenCalledTimes(2);
    expect(drive.files.list.mock.calls[0][0].q).toBe("'folder_ID-1' in parents and trashed = false");
    expect(drive.files.list.mock.calls[1][0].pageToken).toBe('1');
    expect(drive.files.get).not.toHaveBeenCalled();
  });

  it('splits the pictures folder into folders and loose files without downloading', async () => {
    const drive = mockDrive([
      [
        { id: '1', name: '202612_roïbos', mimeType: FOLDER_MIME_TYPE },
        { id: '2', name: 'suelta.jpg', mimeType: 'image/jpeg', size: '10' },
      ],
    ]);
    const { folders, looseFiles } = await createDriveClient({ drive }).listPicturesEntries('pics');
    expect(folders.map((f) => f.name)).toEqual(['202612_roïbos']);
    expect(looseFiles.map((f) => f.name)).toEqual(['suelta.jpg']);
    expect(drive.files.get).not.toHaveBeenCalled();
  });

  it('downloads file content as a Buffer', async () => {
    const drive = mockDrive([[]], Buffer.from('hello'));
    const buf = await createDriveClient({ drive }).downloadFile('file1');
    expect(buf.toString()).toBe('hello');
    expect(drive.files.get).toHaveBeenCalledWith({ fileId: 'file1', alt: 'media' }, { responseType: 'arraybuffer' });
  });

  it('rejects IDs that could alter the query', async () => {
    const client = createDriveClient({ drive: mockDrive([[]]) });
    await expect(client.listFiles("x' or '1'='1")).rejects.toThrow(/Invalid Drive folder ID/);
    await expect(client.listFiles('')).rejects.toThrow();
  });
});
