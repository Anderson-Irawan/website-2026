import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import {fileURLToPath} from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'upload');
const skip = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];

const items = [
  ...fs.readdirSync(root).filter(f => f.endsWith('.html')),
  'case.php', 'sitemap.php', '.htaccess', 'favicon.ico', 'robots.txt',
  'assets', 'lib',
  'css/site.min.css', 'js/site.min.js', 'js/logo-3d.min.js',
];

fs.rmSync(out, {recursive: true, force: true});
for (const item of items) {
  fs.cpSync(path.join(root, item), path.join(out, item), {
    recursive: true,
    filter: src => !skip.includes(path.basename(src)),
  });
}
console.log('Ready to upload: ' + out);

// The zip is written here so that every entry gets normal web permissions
// (folders 755, files 644). Windows zip tools pass on read-only folder flags.
const entries = [];
(function walk(dir, prefix) {
  for (const d of fs.readdirSync(dir, {withFileTypes: true})) {
    if (skip.includes(d.name)) continue;
    const full = path.join(dir, d.name);
    if (d.isDirectory()) {
      entries.push({name: prefix + d.name + '/', data: Buffer.alloc(0), mode: 0o40755});
      walk(full, prefix + d.name + '/');
    } else {
      entries.push({name: prefix + d.name, data: fs.readFileSync(full), mode: 0o100644});
    }
  }
})(out, '');

const now = new Date();
const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

const body = [], index = [];
let offset = 0;
for (const {name, data, mode} of entries) {
  const dir = name.endsWith('/');
  const packed = dir ? data : zlib.deflateRawSync(data);
  const file = Buffer.from(name, 'utf8');
  const common = Buffer.alloc(26);
  common.writeUInt16LE(20, 0);
  common.writeUInt16LE(0x800, 2);
  common.writeUInt16LE(dir ? 0 : 8, 4);
  common.writeUInt16LE(time, 6);
  common.writeUInt16LE(date, 8);
  common.writeUInt32LE(zlib.crc32(data), 10);
  common.writeUInt32LE(packed.length, 14);
  common.writeUInt32LE(data.length, 18);
  common.writeUInt16LE(file.length, 22);

  const local = Buffer.alloc(4);
  local.writeUInt32LE(0x04034b50);
  body.push(local, common, file, packed);

  const head = Buffer.alloc(6);
  head.writeUInt32LE(0x02014b50, 0);
  head.writeUInt16LE((3 << 8) | 20, 4);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(((mode << 16) | (dir ? 0x10 : 0)) >>> 0, 6);
  tail.writeUInt32LE(offset, 10);
  index.push(head, common, tail, file);

  offset += 30 + file.length + packed.length;
}
const central = Buffer.concat(index);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(central.length, 12);
end.writeUInt32LE(offset, 16);

const zip = path.join(root, 'upload.zip');
fs.writeFileSync(zip, Buffer.concat([...body, central, end]));
console.log('Zip for cPanel: ' + zip);
