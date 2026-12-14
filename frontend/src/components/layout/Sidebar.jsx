"use client";
import Link from "next/link";
import { canAccessMenu, userDepartment } from "@/lib/userRoles.mjs";
import { usePathname } from "next/navigation";
import apiBaseUrl from "@/lib/urlEndPoint";
import Tooltip from "@/components/common/Tooltip";
import { X, Menu, LayoutDashboard, Layers, QrCode, Users, Lock, Tv, Zap, TrendingUp, Wrench, Sparkles } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import BrandLogo from "@/components/common/BrandLogo";

export function Sidebar({ user, isCollapsed, onToggleCollapse }) {
  const pathName = usePathname();
  const { t } = useLanguage();

  const logOut = async () => {
    try {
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

  const iconMap = {
    dashboard: LayoutDashboard,
    bomlist: Layers,
    registscan: QrCode,
    datascan: QrCode,
    user: Users,
    "Auth_Production": Lock,
    model: Tv,
    line: Zap,
    uph: TrendingUp,
    repair: Wrench,
    changelog: Sparkles,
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
      titleKey: "sidebar.groupMaster",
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
      titleKey: "sidebar.groupManage",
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
          id: "repair",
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
      titleKey: "sidebar.groupSystem",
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

  const sidebarClasses = `
    relative
    h-screen
    bg-surface-container-lowest border-r border-outline-variant
    flex flex-col
    transition-all duration-300 ease-in-out
    z-50
    ${!isCollapsed ? "w-64" : "w-20"}
  `;

  return (
    <aside
      className={sidebarClasses}
      role="navigation"
    >
      {/* Header */}
      <div className={`p-4 flex-shrink-0 ${isCollapsed ? "flex flex-col items-center gap-2" : "flex items-center justify-between"}`}>
        {!isCollapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo className="w-7 h-7 flex-shrink-0" />
            <div className="flex flex-col min-w-0 leading-none">
              <span className="text-[1.125rem] font-bold text-on-surface tracking-tight">GAS</span>
              <span className="text-[0.625rem] font-semibold text-primary tracking-wider uppercase mt-0.5">Production</span>
            </div>
          </div>
        ) : (
          <BrandLogo className="w-7 h-7 flex-shrink-0" />
        )}
        <button
          onClick={onToggleCollapse}
          className={`btn-touch-target flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 ${
            isCollapsed ? "" : "ml-auto"
          }`}
          aria-label={isCollapsed ? t("sidebar.openSidebar", "Buka sidebar") : t("sidebar.closeSidebar", "Tutup sidebar")}
        >
          <Menu className="w-5 h-5 flex-shrink-0" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-2">
        {isDashboardVisible && (
          <ul className="space-y-1">
            {(() => {
              const IconComponent = iconMap[dashboardItem.id];
              const showText = !isCollapsed;
              const labelText = t(`sidebar.${dashboardItem.id}`, dashboardItem.label);
              return (
                <li key={dashboardItem.id}>
                  <div className="flex items-center px-3">
                    <Tooltip
                      label={isCollapsed ? labelText : null}
                      placement="right"
                    >
                      <Link
                        href={dashboardItem.href}
                        aria-label={isCollapsed ? labelText : undefined}
                        className={`
                          flex-1 h-[56px] rounded-full transition-colors
                          text-[0.875rem] font-medium
                          flex items-center ${showText ? "px-4 gap-3" : "justify-center"}
                          ${
                            pathName === dashboardItem.href
                              ? "bg-secondary-container text-on-secondary-container"
                              : "text-on-surface-variant hover:bg-on-surface/8"
                          }
                        `}
                      >
                        {IconComponent && (
                          <IconComponent className="w-5 h-5 flex-shrink-0" />
                        )}
                        {showText && <span>{labelText}</span>}
                      </Link>
                    </Tooltip>
                  </div>
                </li>
              );
            })()}
          </ul>
        )}

        {visibleGroups.map((group) => {
          const groupTitle = t(group.titleKey, group.label);

          return (
            <div key={group.id} className="mt-5">
              {!isCollapsed && (
                <div className="px-6 pb-2 text-[0.6875rem] font-bold uppercase tracking-wider text-outline">
                  {groupTitle}
                </div>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const IconComponent = iconMap[item.id];
                  const showText = !isCollapsed;
                  const labelText = userDepartment(user).toLowerCase() === "qc" && item.id === "registscan"
                    ? "Rework" : t(`sidebar.${item.id}`, item.label);

                  return (
                    <li key={item.id}>
                      <div className="flex items-center px-3">
                        <Tooltip
                          label={isCollapsed ? labelText : null}
                          placement="right"
                        >
                          <Link
                            href={item.href}
                            aria-label={isCollapsed ? labelText : undefined}
                            className={`
                              flex-1 h-[56px] rounded-full transition-colors
                              text-[0.875rem] font-medium
                              flex items-center ${showText ? "px-4 gap-3" : "justify-center"}
                              ${
                                pathName === item.href
                                  ? "bg-secondary-container text-on-secondary-container"
                                  : "text-on-surface-variant hover:bg-on-surface/8"
                              }
                            `}
                          >
                            {IconComponent && (
                              <IconComponent className="w-5 h-5 flex-shrink-0" />
                            )}
                            {showText && <span>{labelText}</span>}
                          </Link>
                        </Tooltip>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

    </aside>
  );
}
