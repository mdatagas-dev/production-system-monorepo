const { accountRole, userDepartment, USER_ROLES } = require("../../lib/user-role");
const express = require("express");
const router = express.Router();
const prisma = require("../../lib/prisma");

const bcrypt = require("bcrypt");

router.get("/", async (req, res) => {
  const { keyword = "", limit = 10, page = 1 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const isUUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      keyword,
    );
  const where = {
    deleted_at: null,
    ...(req.user && userDepartment(req.user).toLowerCase() !== "it" ? { id: req.user.id } : {}),
    ...(keyword
      ? {
          OR: [
            isUUID ? { id: { equals: keyword } } : undefined,
            { username: { contains: keyword, mode: "insensitive" } },
            { departement: { contains: keyword, mode: "insensitive" } },
            { section: { contains: keyword, mode: "insensitive" } },
            { roleuser: { contains: keyword, mode: "insensitive" } },
            { fullname: { contains: keyword, mode: "insensitive" } },
          ].filter(Boolean),
        }
      : {}),
  };
  try {
    const result = await prisma.users.findMany({
      where,
      skip,
      take: Number(limit),
      orderBy: { created_at: "desc" },
      omit: {
        hash: true,
        password: true,
      },
    });

    const resultIndex = result.map((item, index) => ({
      ...item,
      roleuser: accountRole(item),
      departement: userDepartment(item),
      index: skip + index + 1,
    }));

    const total = await prisma.users.count({ where });
    res.status(200).json({
      data: resultIndex,
      total,
      currentPages: Number(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    // console.error(error);
    res.status(500).json({ error: "Server Internal Error" });
  }
});

router.get("/password/:id", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (userDepartment(req.user).toLowerCase() !== "it") {
    return res.status(403).json({ error: "Akses password hanya untuk departemen IT" });
  }
  try {
    const user = await prisma.users.findFirst({
      where: { id: req.params.id, deleted_at: null },
      select: { password: true },
    });
    if (!user) return res.status(404).json({ error: "Akun tidak ditemukan" });
    return res.json({ password: user.password });
  } catch {
    return res.status(500).json({ error: "Gagal memuat password" });
  }
});

router.put("/update/:id", async (req, res) => {
  const { id } = req.params;
  const { username, password, fullname, roleuser, departement, section } =
    await req.body;

  if (typeof fullname !== "string" || !fullname.trim() || fullname.trim().length > 255) {
    return res.status(400).json({ error: "Nama lengkap wajib diisi (maksimal 255 karakter)" });
  }

  if (!USER_ROLES.includes(roleuser)) {
    return res.status(400).json({ error: "Role tidak valid" });
  }

  if (typeof departement !== "string" || !departement.trim() || departement.trim().length > 255) {
    return res.status(400).json({ error: "Departemen wajib diisi (maksimal 255 karakter)" });
  }

  try {
    const existingUser = await prisma.users.findFirst({
      where: {
        username,
        deleted_at: null,
        NOT: {
          id: id,
        },
      },
    });

    if (existingUser) {
      return res.status(400).json({ error: "Username sudah di gunakan" });
    }

    const currentUser = await prisma.users.findUnique({
      where: { id },
    });

    const result = await prisma.users.update({
      where: { id: id },
      data: {
        username,
        departement: departement.trim(),
        section,
        roleuser,
        fullname: fullname.trim(),
        password: password && password.trim() !== "" ? password : currentUser?.password,
        hash:
          password && password.trim() !== ""
            ? await bcrypt.hash(password, 10)
            : currentUser?.hash,
      },
      omit: {
        hash: true,
        password: true,
      },
    });

    res.status(201).json({ message: "Updated success", result });
    // console.log("Updated success");
  } catch (error) {
    // console.error(error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

router.post("/regist", async (req, res) => {
  const { username, password, fullname, roleuser, departement, section } =
    req.body;

  if (typeof fullname !== "string" || !fullname.trim() || fullname.trim().length > 255) {
    return res.status(400).json({ error: "Nama lengkap wajib diisi (maksimal 255 karakter)" });
  }

  if (!USER_ROLES.includes(roleuser)) {
    return res.status(400).json({ error: "Role tidak valid" });
  }

  if (typeof password !== "string" || !password.trim()) {
    return res.status(400).json({ error: "Password wajib diisi" });
  }

  if (typeof departement !== "string" || !departement.trim() || departement.trim().length > 255) {
    return res.status(400).json({ error: "Departemen wajib diisi (maksimal 255 karakter)" });
  }

  try {
    const existingUser = await prisma.users.findFirst({
      where: {
        deleted_at: null,
        OR: [{ username: { contains: username, mode: "insensitive" } }],
      },
    });

    if (existingUser) {
      return res.status(400).json({ error: "username are already registered" });
    }

    // enkripsi password agar aman
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.users.create({
      data: {
        username,
        hash: hashedPassword,
        password,
        fullname: fullname.trim(),
        roleuser,
        departement: departement.trim(),
        section,
      },
      omit: {
        hash: true,
        password: true,
      },
    });
    res.status(201).json({ message: "Registration successful", user: newUser });
  } catch (error) {
    // console.error(error);
    res.status(500).json({ error: "a registration error occurred" });
  }
});

router.delete("/delete/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await prisma.users.update({
      where: { id, deleted_at: null },
      data: { deleted_at: new Date() },
      omit: {
        hash: true,
        password: true,
      },
    });
    res.status(200).json({ message: "delete successful", result });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Akun tidak ditemukan" });
    // console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});
module.exports = router;
