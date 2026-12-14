"use client";
import Image from "next/image";
import Logo from "../../public/logogas.jpeg";
import Link from "next/link";
import { canAccessMenu, userDepartment } from "@/lib/userRoles.mjs";
import { usePathname } from "next/navigation";
import apiBaseUrl from "@/lib/urlEndPoint";

export default function SideBar({ user }) {
  const fullName = user?.fullname || "Pengguna";
  const pathName = usePathname();

  const logOut = async () => {
    try {
      // Hapus session di backend (Redis) + cookie browser.
      // Pakai apiBaseUrl, bukan NEXT_PUBLIC_API_BASE_URL_DEV langsung: di
      // bundel produksi variabel itu masih menunjuk ke localhost.
      await fetch(`${apiBaseUrl}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error(error);
    } finally {
      localStorage.removeItem("user");
      window.location.href = "/auth/login";
    }
  };
  const dashboardItem = {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    roles: "all",
  };

  const isDashboardVisible = canAccessMenu(user, "all");

  const menuGroups = [
    {
      id: "master",
      label: "MASTER",
      items: [
        {
          id: "user",
          label: "User",
          href: "/master/users",
          roles: ["it"],
        },
        {
          id: "model",
          label: "Model",
          href: "/master/models",
          roles: ["eng"],
        },
        {
          id: "line",
          label: "Line",
          href: "/master/lines",
          roles: ["eng"],
        },
        {
          id: "bomlist",
          label: "Bomlist",
          href: "/master/bomlists",
          roles: ["eng"],
        },
        {
          id: "uph",
          label: "UPH",
          href: "/master/uph",
          roles: ["admin"],
        },
      ],
    },
    {
      id: "manage",
      label: "KELOLA",
      items: [
        {
          id: "registscan",
          label: "Scanning",
          href: "/manage/scannings",
          roles: ["ppc", "it", "qc"],
        },
        {
          id: "datascan",
          label: "Data Scan",
          href: "/manage/datascans",
          roles: ["it"],
        },
        {
          id: "repair TCL",
          label: "Repair",
          href: "/manage/repairs",
          roles: ["qc"],
          role: "superuser",
        },
      ],
    },
    {
      id: "system",
      label: "SISTEM",
      items: [
        {
          id: "Auth_Production",
          label: "Auth Production",
          href: "/system/pins/create",
          roles: ["it"],
        },
        {
          id: "changelog",
          label: "Log Rilis",
          href: "/system/changelogs",
          roles: "all",
        },
      ],
    },
  ];

  const visibleGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessMenu(user, item.roles, item.role)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div
      className={`w-[15%] h-screen relative bg-[#050350] text-white flex flex-col ${
        user === null ? "hidden" : "block"
      }`}
    >
      <div className="flex items-center justify-center py-6">
        <Image
          src={Logo}
          alt="Logo gas"
          width={120}
          height={120}
          className="rounded-md"
          priority
        />
      </div>

      {/* Navigation */}
      <div className="flex flex-col gap-3 overflow-y-auto flex-1">
        {isDashboardVisible && (
          <ul className="flex flex-col gap-1">
            <li>
              <Link
                href={dashboardItem.href}
                className={`block px-3 py-2 text-sm hover:bg-blue-600 ${
                  pathName === dashboardItem.href ? "bg-blue-700" : ""
                }`}
              >
                {dashboardItem.label}
              </Link>
            </li>
          </ul>
        )}

        {visibleGroups.map((group) => (
          <div key={group.id} className="mt-2">
            <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
              {group.label}
            </div>
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={`block px-3 py-2 text-sm hover:bg-blue-600 ${
                      pathName === item.href ? "bg-blue-700" : ""
                    }`}
                  >
                    {userDepartment(user).toLowerCase() === "qc" && item.id === "registscan" ? "Rework" : item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {/* Logout */}
        <div className="mt-auto pt-4">
          <button
            onClick={logOut}
            className="w-full text-left px-4 py-3 hover:bg-red-600 bg-red-500"
          >
            Logout
          </button>
        </div>
      </div>
      <div className="font-semibold text-center text-[18px] absolute bottom-0 mb-6">
        <table className="table">
          <tbody>
            <tr className="border-b-4 border-indigo-500">
              <td>Name</td>
              <td>: {fullName}</td>
            </tr>
            <tr className="border-b-4 border-indigo-500">
              <td>Role</td>
              <td>: {user?.roleuser}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
