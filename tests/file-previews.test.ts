import { deflateRawSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { filePreviewRoutes } from '../src/server/file-previews.js';
import { readLimits } from '../src/server/limits.js';
import { Platform } from '../src/server/platform.js';
import { Runner } from '../src/server/runner.js';
import { Store } from '../src/server/store.js';
import { WorkspaceStore } from '../src/server/workspace.js';
import { delimiterOf, isNumber } from '../src/client/csv.js';
import {
  columnOf,
  dateText,
  isDateFormat,
} from '../src/client/office/sheet.js';
import { openZip } from '../src/client/office/zip.js';

const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach((fn) => fn()));

const TOKEN = 'owner-token-for-this-test-only-0123456789';

function fixture() {
  const store = new Store(':memory:');
  const ws = new WorkspaceStore(':memory:', 'owner');
  cleanup.push(() => {
    store.close();
    ws.close();
  });
  const config = { mode: 'live' as const, baseUrl: 'https://example.com' };
  const platform = new Platform(store, ws, {
    baseUrl: config.baseUrl,
    voiceName: 'marin',
    limits: readLimits({}),
  });
  const app = createApp({
    store,
    runner: new Runner(store, config),
    config,
    platform,
    ownerToken: TOKEN,
  });
  const spaceId = ws.spaces()[0]!.id;
  const save = (name: string, text: string) =>
    ws.spaceFiles.create(
      spaceId,
      { name, data: Buffer.from(text) },
      { maxBytes: 1_000_000 },
    );
  return { app, platform, spaceId, save };
}
const post = (body: unknown, token?: string) => ({
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
  body: JSON.stringify(body),
});

describe('live HTML previews', () => {
  const page = '<h1>Hi</h1><script>document.title = 1</script>';

  it('shows a page by its ticket alone, in a sandbox that reaches nothing', async () => {
    const { app, spaceId, save } = fixture();
    const file = save('page.html', page);
    const path = `/api/spaces/${spaceId}/files/${file.id}/preview`;
    expect((await app.request(path, post({ web: false }))).status).toBe(401);
    const made = await app.request(path, post({ web: false }, TOKEN));
    expect(made.status).toBe(201);
    const { url } = (await made.json()) as { url: string };
    const shown = await app.request(url);
    expect(shown.status).toBe(200);
    expect(await shown.text()).toBe(page);
    const policy = shown.headers.get('content-security-policy')!;
    expect(policy).toContain('sandbox allow-scripts;');
    expect(policy).not.toContain('allow-same-origin');
    expect(policy).toContain("default-src 'none'");
    expect(policy).not.toContain('https:');
    // A guessed ticket shows nothing, and the exemption is for reading only.
    expect(
      (await app.request(`/api/file-previews/${'0'.repeat(48)}`)).status,
    ).toBe(404);
    expect((await app.request(url, post({}))).status).toBe(401);
  });

  it('loads from the web only when asked, refuses other files and ends', async () => {
    const { platform, spaceId, save } = fixture();
    let now = 0;
    const app = filePreviewRoutes(platform, () => now);
    const at = (id: string) => `/spaces/${spaceId}/files/${id}/preview`;
    const made = await app.request(
      at(save('page.html', page).id),
      post({ web: true }),
    );
    const path = ((await made.json()) as { url: string }).url.slice(4);
    const shown = await app.request(path);
    const policy = shown.headers.get('content-security-policy')!;
    expect(policy).toContain("script-src 'unsafe-inline' 'unsafe-eval' https:");
    // Still nowhere to send anything it computes.
    expect(policy).not.toContain('connect-src');
    now = 10 * 60_000;
    expect((await app.request(path)).status).toBe(404);
    const text = save('notes.txt', 'x');
    expect((await app.request(at(text.id), post({ web: false }))).status).toBe(
      400,
    );
  });
});

/** A ZIP archive with one packed piece, as Word and Excel write them. */
function zip(name: string, text: string) {
  const data = deflateRawSync(Buffer.from(text));
  const local = Buffer.alloc(30 + name.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26);
  local.write(name, 30);
  const entry = Buffer.alloc(46 + name.length);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt32LE(data.length, 20);
  entry.writeUInt16LE(name.length, 28);
  entry.write(name, 46);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(local.length + data.length, 16);
  return new Uint8Array(Buffer.concat([local, data, entry, end]));
}

describe('Word, Excel and CSV files', () => {
  it('unpacks a piece, and stops one that grows too large', async () => {
    const bytes = zip('a.xml', '<a/>'.repeat(1000));
    const piece = await openZip(bytes)('a.xml');
    expect(new TextDecoder().decode(piece)).toBe('<a/>'.repeat(1000));
    expect(await openZip(bytes)('b.xml')).toBeUndefined();
    await expect(openZip(bytes, 100)('a.xml')).rejects.toThrow('too large');
    expect(() => openZip(new Uint8Array(100))).toThrow('damaged');
  });

  it('reads cell places and dates', () => {
    expect([columnOf('A1'), columnOf('Z9'), columnOf('AB12')]).toEqual([
      0, 25, 27,
    ]);
    expect(dateText(45292)).toBe('2024-01-01');
    expect(dateText(45292.5)).toBe('2024-01-01 12:00');
    expect(dateText(0.25)).toBe('06:00');
    expect(isDateFormat(14)).toBe(true);
    expect(isDateFormat(164, 'dd/mm/yyyy')).toBe(true);
    expect(isDateFormat(165, '#,##0.00 "days"')).toBe(false);
    expect(isDateFormat(0)).toBe(false);
  });

  it('tells semicolons from commas and numbers from words', () => {
    expect(delimiterOf('a;b;c\n1,5;2;3')).toBe(';');
    expect(delimiterOf('a,b\n1;2')).toBe(',');
    expect(['1,200', '-3.5', '€12', '40%'].every(isNumber)).toBe(true);
    expect(['', 'v2', '2024-01-01'].some(isNumber)).toBe(false);
  });
});
