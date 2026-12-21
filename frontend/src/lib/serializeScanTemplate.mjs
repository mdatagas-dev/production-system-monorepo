import JSZip from 'sheetjs-style/jszip.js';

export function serializeScanTemplate(XLSX, workbook) {
  const zip = new JSZip(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
  let sheetXml = zip.file('xl/worksheets/sheet1.xml').asText();
  const inputStyles = new Set();
  for (const cell of sheetXml.matchAll(/<c\b[^>]*\br="B\d+"[^>]*>/g)) {
    const style = cell[0].match(/\bs="(\d+)"/);
    if (style) inputStyles.add(Number(style[1]));
  }
  if (!inputStyles.size) throw new Error('Scan input styles are missing');

  // sheetjs-style 0.15.8 omits cell protection; unlock only the input styles.
  const stylesXml = zip.file('xl/styles.xml').asText().replace(/<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/, block => {
    let index = 0;
    return block.replace(/<xf\b[^>]*?\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g, xf => {
      if (!inputStyles.has(index++)) return xf;
      const unlocked = xf.replace(/\sapplyProtection="[^"]*"/g, '').replace(/<protection\b[^>]*\/>/g, '');
      return unlocked.endsWith('/>')
        ? unlocked.replace(/\/>$/, ' applyProtection="1"><protection locked="0"/></xf>')
        : unlocked.replace(/^<xf\b/, '<xf applyProtection="1"').replace(/<\/xf>$/, '<protection locked="0"/></xf>');
    });
  });
  sheetXml = sheetXml.replace(/<sheetView\b([^>]*?)\/>/, '<sheetView$1><selection activeCell="B1" sqref="B1"/></sheetView>');
  zip.file('xl/styles.xml', stylesXml);
  zip.file('xl/worksheets/sheet1.xml', sheetXml);
  return zip.generate({ type: 'uint8array' });
}

