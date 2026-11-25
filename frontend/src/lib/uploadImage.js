const fetchWithAuth = require("./fetchWithAuth");
const apiBaseUrl = require("./urlEndPoint");

// Foto dikirim sebagai byte file (bukan JSON) ke POST /model/upload; yang
// dikembalikan path relatif (/uploads/models/...) untuk disimpan ke
// linkimage. Sesi ikut terkirim lewat cookie, sama seperti fetchWithAuth.
const uploadImage = async (file) => {
  const result = await fetchWithAuth(`${apiBaseUrl}/model/upload`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });

  if (result?.error) throw new Error(result.error);
  if (!result?.url) throw new Error("Respons upload foto tidak valid");
  return result.url;
};

module.exports = uploadImage;
