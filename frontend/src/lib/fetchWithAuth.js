const apiBaseUrl = require("./urlEndPoint");

const fetchWithAuth = async (url, option = {}, includeStatus = false) => {
  // Backend memakai session Redis via HttpOnly cookie (session_id),
  // jadi cukup kirim cookie, tanpa header Authorization.
  let res = await fetch(url, {
    ...option,
    credentials: "include",
    headers: {
      ...option.headers,
      // Upload foto mengirim byte file, jadi Content-Type yang dipanggil
      // sendiri harus menang atas default JSON.
      "Content-Type": option.headers?.["Content-Type"] || "application/json",
    },
  });

  // Session invalid/expired -> bersihkan state lokal, paksa login ulang
  if (res.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("user");
      window.dispatchEvent(new Event("auth:expired"));
    }
  }

  const body = await res.json();
  return includeStatus ? { status: res.status, body } : body;
};

module.exports = fetchWithAuth;
