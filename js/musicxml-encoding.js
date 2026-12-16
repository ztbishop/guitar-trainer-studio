// Inspect the XML declaration bytes, since an ASCII export may also claim
// UTF-16. Only give the native reader a new buffer when the mark is missing.
export function xmlReaderBytes(bytes) {
  const [a,b,c,d]=bytes.subarray(0,4);
  const le=a===60 && b===0 && c===63 && d===0;
  const be=a===0 && b===60 && c===0 && d===63;
  if (!le && !be) return bytes;
  const marked=new Uint8Array(bytes.length+2);
  marked.set(le ? [0xff,0xfe] : [0xfe,0xff]);
  marked.set(bytes,2);
  return marked;
}

export function decodeScoreXml(bytes) {
  const input=xmlReaderBytes(bytes);
  const encoding=input[0]===0xff && input[1]===0xfe ? 'utf-16le' :
    input[0]===0xfe && input[1]===0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding).decode(input);
}
