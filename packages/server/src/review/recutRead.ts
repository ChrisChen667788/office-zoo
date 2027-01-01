import { openSync, closeSync, readSync, constants, fstatSync } from 'node:fs';

export function read(path: string, limit = 40 * 1024 * 1024) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const file = fstatSync(fd);
    if (!file.isFile() || file.size < 1 || file.size > limit) throw Error('size');
    const b = Buffer.alloc(file.size);
    let cursor = 0;
    while (cursor < b.length) {
      const n = readSync(fd, b, cursor, b.length - cursor, null);
      if (!n) throw Error('read');
      cursor += n;
    }
    if (fstatSync(fd).size !== file.size) throw Error('changed');
    return b;
  } finally {
    closeSync(fd);
  }
}
