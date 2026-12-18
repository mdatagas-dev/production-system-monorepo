// Web Serial exposes adapter type, not a stable physical serial number.
// Reserve the whole USB identity across tabs, independent of the caller's role.
const held = new WeakSet();

export async function claimPort(port, locks, otherKey, browser) {
  const { usbVendorId, usbProductId } = port.getInfo();
  const usb = Number.isInteger(usbVendorId) && Number.isInteger(usbProductId);
  const busy = () => new Error("Port sedang digunakan perangkat atau tab lain");
  const checkAssignment = () => {
    let other;
    try { other = JSON.parse(browser.localStorage.getItem(otherKey)); }
    catch { return; }
    if (usb && other?.usbVendorId === usbVendorId && other.usbProductId === usbProductId) {
      throw new Error("Port sudah terdaftar untuk " + (otherKey === "gas.scalePort" ? "timbangan" : "Andon"));
    }
  };
  if (!locks || !usb) {
    checkAssignment();
    if (held.has(port)) throw busy();
    held.add(port);
    return () => held.delete(port);
  }
  const key = `gas.serial.${usbVendorId}.${usbProductId}`;
  return new Promise((resolve, reject) => {
    locks.request(key, { mode: "exclusive", ifAvailable: true }, lock => {
      if (!lock) throw busy();
      checkAssignment();
      // The lock manager holds the lock until this inner promise settles.
      return new Promise(release => resolve(release));
    }).catch(reject);
  });
}
