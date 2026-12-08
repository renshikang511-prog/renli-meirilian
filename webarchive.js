const utf8 = new TextDecoder();
const utf16 = new TextDecoder("utf-16be");

// Read the main page and embedded images from Safari's binary Web Archive.
export function readWebArchive(bytes) {
  if (utf8.decode(bytes.subarray(0, 8)) !== "bplist00" || bytes.length < 40) {
    throw new Error("无法读取此网页归档，请使用 Safari 保存的网页归档或 HTML 文件。");
  }
  const trailer = bytes.length - 32;
  const offsetSize = bytes[trailer + 6];
  const refSize = bytes[trailer + 7];
  function integer(start, size) {
    if (size < 1 || size > 8 || start < 0 || start + size > bytes.length) throw new Error("网页归档格式异常。");
    let value = 0;
    for (let index = 0; index < size; index += 1) value = value * 256 + bytes[start + index];
    if (!Number.isSafeInteger(value)) throw new Error("网页归档格式异常。");
    return value;
  }
  const objectCount = integer(trailer + 8, 8);
  const first = integer(trailer + 16, 8);
  const offsets = integer(trailer + 24, 8);
  if (!objectCount || objectCount > 100000 || offsets + objectCount * offsetSize > trailer) {
    throw new Error("网页归档格式异常。");
  }
  const known = new Map();
  function object(ref, depth = 0) {
    if (known.has(ref)) return known.get(ref);
    if (depth > 25 || ref >= objectCount) throw new Error("网页归档格式异常。");
    const start = integer(offsets + ref * offsetSize, offsetSize);
    if (start < 8 || start >= offsets) throw new Error("网页归档格式异常。");
    const type = bytes[start] >> 4;
    const info = bytes[start] & 15;
    if (type === 0) return info === 9 ? true : info === 8 ? false : null;
    if (type === 1) return integer(start + 1, 2 ** info);
    if ([2, 3, 8].includes(type)) return null;
    let size = info;
    let body = start + 1;
    if (info === 15) {
      if ((bytes[body] >> 4) !== 1) throw new Error("网页归档格式异常。");
      const width = 2 ** (bytes[body] & 15);
      size = integer(body + 1, width);
      body += width + 1;
    }
    const multiplier = type === 6 ? 2 : type === 13 ? refSize * 2 : type === 10 ? refSize : 1;
    if (body + size * multiplier > offsets) throw new Error("网页归档格式异常。");
    let value;
    if (type === 4) value = bytes.subarray(body, body + size);
    else if (type === 5 || type === 7) value = utf8.decode(bytes.subarray(body, body + size));
    else if (type === 6) value = utf16.decode(bytes.subarray(body, body + size * 2));
    else if (type === 10 || type === 13) {
      value = type === 10 ? [] : Object.create(null);
      known.set(ref, value);
      for (let index = 0; index < size; index += 1) {
        const child = object(integer(body + index * refSize, refSize), depth + 1);
        if (type === 10) value.push(child);
        else if (typeof child === "string") {
          value[child] = object(integer(body + (size + index) * refSize, refSize), depth + 1);
        }
      }
    } else throw new Error("网页归档含有无法读取的数据。");
    known.set(ref, value);
    return value;
  }
  const parsed = object(first);
  const page = parsed?.WebMainResource;
  if (!(page?.WebResourceData instanceof Uint8Array)) throw new Error("网页归档未包含主页面。");
  let decoder = utf8;
  try { decoder = new TextDecoder(page.WebResourceTextEncodingName || "utf-8"); } catch {}
  const images = new Map();
  for (const resource of parsed.WebSubresources || []) {
    if (/^image\/(?:png|jpeg|webp|gif)$/.test(resource?.WebResourceMIMEType)
      && resource.WebResourceData instanceof Uint8Array && typeof resource.WebResourceURL === "string") {
      images.set(resource.WebResourceURL, new Blob([resource.WebResourceData], { type: resource.WebResourceMIMEType }));
    }
  }
  return { html: decoder.decode(page.WebResourceData), pageUrl: page.WebResourceURL, images };
}
