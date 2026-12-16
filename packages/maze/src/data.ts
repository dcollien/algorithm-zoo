// Share links carry the maze as gzipped JSON, base64 encoded in the query string

export const isCompressionSupported = () =>
  typeof CompressionStream !== "undefined" &&
  typeof DecompressionStream !== "undefined";

const b64decode = (str: string) =>
  Uint8Array.from(window.atob(str), (char) => char.charCodeAt(0));

const b64encode = (bytes: Uint8Array) =>
  window.btoa(String.fromCharCode(...bytes));

const compressJson = async (data: unknown) => {
  const stream = new Blob([JSON.stringify(data)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const buffer = await new Response(stream).arrayBuffer();
  return b64encode(new Uint8Array(buffer));
};

const decompressJson = async (b64Data: string): Promise<unknown> => {
  const stream = new Blob([b64decode(b64Data)])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).json();
};

export const decompressUrlData = async (urlEncodedData: string) => {
  if (urlEncodedData === "") return null;
  return decompressJson(decodeURIComponent(urlEncodedData));
};

export const compressUrlData = async (data: unknown) => {
  if (data === null) return "";
  return encodeURIComponent(await compressJson(data));
};
