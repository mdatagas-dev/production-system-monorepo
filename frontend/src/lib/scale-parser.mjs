// Only signed net/kg frames verified against TBS-15CC captures are accepted.
export function parseScaleFrame(raw, receivedAt) {
  const match = /^(ST|US),NT,([+-]) (\d{1,2})\.(\d{4})kg$/.exec(raw);
  if (!match) throw new Error("Unknown or malformed scale frame");
  const decigrams = Number(match[3]) * 10000 + Number(match[4]);
  if (decigrams > 150000 || decigrams % 5 !== 0) throw new Error("Weight outside TBS-15CC capacity or resolution");
  const value = decigrams === 0 ? 0 : decigrams / 10000 * (match[2] === "-" ? -1 : 1);
  return { value, unit: "kg", stable: match[1] === "ST", mode: "net", receivedAt, raw };
}

export function createScaleDecoder(onReading, onError) {
  let buffer = "", dropping = false, previous = -1;
  return (bytes, receivedAt) => {
    for (const byte of bytes) {
      if (!dropping) buffer += String.fromCharCode(byte);
      if (previous === 13 && byte === 10) {
        if (!dropping) {
          try { onReading(parseScaleFrame(buffer.slice(0, -2), receivedAt)); }
          catch (error) { onError(error); }
        }
        buffer = "";
        dropping = false;
      } else if (!dropping && buffer.length > 64) {
        buffer = "";
        dropping = true;
        onError(new Error("Scale frame exceeds 64 bytes; waiting for CRLF"));
      }
      previous = byte;
    }
  };
}

export function scaleReadingState(reading, connected, now, freshnessMs) {
  if (!connected) return "Disconnected";
  if (!reading) return "Waiting for valid frame";
  if (now - reading.receivedAt > freshnessMs) return "Stale";
  return reading.stable ? "Stable" : "Unstable";
}
