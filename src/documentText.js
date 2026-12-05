const zlib = require('node:zlib');

const MAX_ARCHIVE_ENTRIES = 5000;
const MAX_EXTRACTED_BYTES = 12 * 1024 * 1024;

function findZipDirectory(buffer) {
  const min = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= min; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  throw new Error('Office hujjatining ZIP tarkibi o‘qilmadi.');
}

function readZipTextEntries(buffer, predicate) {
  const eocd = findZipDirectory(buffer);
  const entriesCount = buffer.readUInt16LE(eocd + 10);
  let cursor = buffer.readUInt32LE(eocd + 16);
  if (entriesCount > MAX_ARCHIVE_ENTRIES || entriesCount === 0xffff || cursor === 0xffffffff) {
    throw new Error('Office fayli juda murakkab yoki ZIP64 formatida; bu format hozircha qo‘llanmaydi.');
  }
  const output = new Map();
  let extractedTotal = 0;
  for (let index = 0; index < entriesCount; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error('Office ZIP tarkibi buzilgan.');
    const flags = buffer.readUInt16LE(cursor + 8);
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const nameStart = cursor + 46;
    const name = buffer.toString('utf8', nameStart, nameStart + nameLength);
    cursor = nameStart + nameLength + extraLength + commentLength;
    if (!predicate(name)) continue;
    if ((flags & 1) || uncompressedSize > MAX_EXTRACTED_BYTES || extractedTotal + uncompressedSize > MAX_EXTRACTED_BYTES) {
      throw new Error('Hujjat ichidagi matn hajmi ruxsat etilgan chegaradan oshdi.');
    }
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('Office hujjati buzilgan.');
    const localName = buffer.readUInt16LE(localOffset + 26);
    const localExtra = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localName + localExtra;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) throw new Error('Office hujjatidagi ma’lumotlar to‘liq emas.');
    const compressed = buffer.subarray(dataStart, dataEnd);
    let content;
    if (method === 0) content = compressed;
    else if (method === 8) content = zlib.inflateRawSync(compressed, { maxOutputLength: MAX_EXTRACTED_BYTES });
    else throw new Error('Office hujjatida qo‘llanmaydigan siqish turi bor.');
    if (content.length !== uncompressedSize) throw new Error('Office hujjati yaxlitligi tekshiruvidan o‘tmadi.');
    extractedTotal += content.length;
    output.set(name, content.toString('utf8'));
  }
  return output;
}

function decodeXml(value) {
  return value.replace(/&#(x[\da-f]+|\d+);/gi, (_, code) => {
    const point = code[0].toLowerCase() === 'x' ? Number.parseInt(code.slice(1), 16) : Number.parseInt(code, 10);
    return Number.isFinite(point) && point <= 0x10ffff ? String.fromCodePoint(point) : '';
  }).replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');
}

function xmlText(xml) {
  return decodeXml(xml.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function extractOfficeText(buffer, extension) {
  if (extension === '.docx') {
    const parts = readZipTextEntries(buffer, (name) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(name));
    const result = [...parts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, xml]) => {
      const separated = xml.replace(/<w:(p|tr)(\s|>)/g, '\n<w:$1$2').replace(/<w:tab\b[^>]*\/>/g, '\t').replace(/<w:br\b[^>]*\/>/g, '\n');
      return `${name}\n${xmlText(separated)}`;
    }).join('\n');
    if (!result.trim()) throw new Error('DOCX hujjatidan matn topilmadi.');
    return result.slice(0, 30000);
  }
  if (extension === '.xlsx') {
    const parts = readZipTextEntries(buffer, (name) => name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
    const sharedXml = parts.get('xl/sharedStrings.xml') || '';
    const shared = [...sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => xmlText(m[1]));
    const sheets = [...parts.entries()].filter(([name]) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name)).sort(([a], [b]) => a.localeCompare(b));
    const rows = [];
    for (const [name, xml] of sheets) {
      rows.push(name);
      for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
        const values = [...row[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)].map((cell) => {
          const type = /\bt="([^"]+)"/.exec(cell[1])?.[1];
          const value = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(cell[2])?.[1];
          if (type === 's' && value !== undefined) return shared[Number(value)] || '';
          if (type === 'inlineStr') return xmlText(cell[2]);
          return value === undefined ? '' : xmlText(value);
        });
        rows.push(values.join('\t'));
      }
    }
    const result = rows.join('\n').trim();
    if (!result) throw new Error('XLSX jadvalidan matn yoki qiymat topilmadi.');
    return result.slice(0, 30000);
  }
  if (extension === '.pptx') {
    const parts = readZipTextEntries(buffer, (name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    const result = [...parts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, xml]) => `${name}\n${xmlText(xml)}`).join('\n');
    if (!result.trim()) throw new Error('Taqdimotdan matn topilmadi.');
    return result.slice(0, 30000);
  }
  throw new Error('Bu Office formati qo‘llanmaydi. DOCX, XLSX yoki PPTX yuboring.');
}

module.exports = { extractOfficeText };
