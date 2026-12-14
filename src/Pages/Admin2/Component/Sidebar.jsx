import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Button from "./Button";

import {
  BarChart3,
  LayoutDashboard,
  MessageSquare,
  TrendingUp, Target,
  PenTool,
  Settings,
  Database,
  Globe,
  Star,
  CalendarDays
} from "lucide-react";

const Sidebar = ({ isSidebarOpen, onClose }) => {
  const navigate = useNavigate();
  const [customLogo, setCustomLogo] = useState(() => localStorage.getItem("stkx_dashboard_logo") || "");

  useEffect(() => {
    const updateLogo = () => {
      setCustomLogo(localStorage.getItem("stkx_dashboard_logo") || "");
    };
    window.addEventListener("storage", updateLogo);
    return () => window.removeEventListener("storage", updateLogo);
  }, []);

  // =====================================
  // LOGOUT HANDLER
  // =====================================
  const handleLogout = () => {
    sessionStorage.removeItem("Role");
    localStorage.removeItem("Role");
    localStorage.removeItem("stkx_admin_token");
    sessionStorage.removeItem("stkx_admin_token");
    sessionStorage.removeItem("DummyToken");
    onClose?.();
    navigate("/stiknex-secure-login-portal", { replace: true });
  };

  // =====================================
  // MENU ITEMS
  // =====================================
  const menuItems = [
    {
      name: "Dashboard",
      path: "/dashboard/admin",
      icon: LayoutDashboard,
    },
    {
      name: "Analytics",
      path: "/dashboard/admin/analytics",
      icon: BarChart3,
    },
    {
      name: "Google Trends",
      path: "/dashboard/admin/trends",
      icon: TrendingUp,
    },
    {
      name: "Google Calendar",
      path: "/dashboard/admin/calendar",
      icon: CalendarDays,
    },
        {
      name: "SEO Intelligence",
      path: "/dashboard/admin/seo",
      icon: Target,
    },
    {
      name: "Blog Manager",
      path: "/dashboard/admin/blog",
      icon: PenTool,
    },
    {
      name: "External Projects",
      path: "/dashboard/admin/external",
      icon: Globe,
    },
    {
      name: "Messages & Feedback",
      path: "/dashboard/admin/messages",
      icon: MessageSquare,
    },
    {
      name: "Review Manager",
      path: "/dashboard/admin/reviews",
      icon: Star,
    },
    {
      name: "Feedback",
      path: "/dashboard/admin/feedback",
      icon: MessageSquare,
    },
    {
      name: "Storage",
      path: "/dashboard/admin/storage",
      icon: Database,
    },
    {
      name: "Site Settings",
      path: "/dashboard/admin/settings",
      icon: Settings,
    },
  ];

  return (
    <aside
      aria-label="Admin sidebar"
      className={`
        fixed inset-y-0 left-0 z-50
        flex h-dvh w-[min(82vw,280px)] flex-col
        overflow-hidden
        border-r border-white/50
        shadow-[8px_0_30px_rgba(40,70,80,0.08)]
        backdrop-blur-2xl
        transition-transform duration-300 ease-in-out
        ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
        lg:w-60
        lg:backdrop-blur-none
        lg:shadow-[8px_0_32px_rgba(78,108,125,0.12)]
      `}
    >
      {/* =====================================
          LOGO
      ===================================== */}
      <div className="shrink-0 px-3 sm:px-4">
        <div
          className="
            flex min-h-[88px] items-center gap-3
            border-b border-white/40
            lg:min-h-[96px]
          "
        >
          {customLogo ? (
            <div className="flex items-center gap-2.5 w-full overflow-hidden">
              <img
                src={customLogo}
                alt="Dashboard Logo"
                className="h-10 w-10 object-contain rounded-lg border border-white/20 bg-white/20 p-1 shrink-0"
              />
              <span className="font-bold text-lg truncate tracking-tight text-slate-800 dark:text-white">
                Dashboard
              </span>
            </div>
          ) : (
            <h1
              className="
                w-full text-2xl font-bold tracking-tight
                text-indigo-500 sm:text-3xl lg:text-left
              "
            >
              <span>STIK</span>
              <span
                className="
                  bg-[radial-gradient(circle,rgba(99,102,241,1)_0%,rgba(168,85,247,1)_100%)]
                  bg-clip-text text-transparent
                "
              >
                NEX
              </span>
            </h1>
          )}
        </div>
      </div>

      {/* =====================================
          SCROLLABLE MENU
      ===================================== */}
      <nav
        aria-label="Admin navigation"
        className="
          min-h-0 flex-1 overflow-y-auto px-3 pt-5 pb-24 sm:px-4
        "
      >
        <div className="flex flex-col gap-1.5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.path}
                logo={<Icon size={19} strokeWidth={1.8} />}
                data={item.name}
                path={item.path}
                onClick={onClose}
              />
            );
          })}
        </div>
      </nav>

      {/* =====================================
          FIXED LOGOUT BUTTON
      ===================================== */}
      <div
        className="
          absolute bottom-0 left-0 w-full border-t border-white/40
          logout-button p-3 backdrop-blur-2xl sm:p-4 lg:backdrop-blur-none
        "
      >
        <button 
          type="button" 
          onClick={handleLogout}  
          style={{fontWeight:"800 !important"}} 
          className="text-white sidebar-link w-full text-left"
        >
          LogOut
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
