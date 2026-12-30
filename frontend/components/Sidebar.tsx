"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GitPullRequest,
  LayoutDashboard,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  ScrollText,
  Settings,
  History,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <Link
      href="/"
      className={`flex items-center gap-2.5 ${collapsed ? "justify-center" : "px-1"}`}
      aria-label="PlumbLine home"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <line
          x1="12"
          y1="2"
          x2="12"
          y2="14"
          stroke="var(--color-accent)"
          strokeWidth="2"
        />
        <path d="M12 14 L7.5 21 L16.5 21 Z" fill="var(--color-accent)" />
        <line
          x1="4"
          y1="21"
          x2="20"
          y2="21"
          stroke="var(--color-accent-border)"
          strokeWidth="1.5"
        />
      </svg>
      {!collapsed && (
        <span className="text-[17px] font-semibold tracking-tight text-text">
          PlumbLine
        </span>
      )}
    </Link>
  );
}

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/drifts", label: "Drift", icon: Radar },
  { href: "/timeline", label: "Timeline", icon: History },
  { href: "/scans", label: "Scans", icon: ScrollText },
  { href: "/reconciliations", label: "Reconciliations", icon: GitPullRequest },
  { href: "/infrastructure", label: "Infrastructure", icon: Layers },
];
const SETTINGS = { href: "/settings", label: "Settings", icon: Settings };

function itemClass(collapsed: boolean, active = false) {
  return `flex min-h-9 w-full items-center gap-3 rounded-md text-[14px] transition-colors pointer-coarse:min-h-11 ${
    collapsed ? "justify-center" : "px-2.5"
  } ${
    active
      ? "bg-selected font-medium text-text"
      : "text-muted hover:bg-hover hover:text-text"
  }`;
}

/** Everything inside the navigation, shared by the desktop rail and the
 *  phone drawer. */
function NavBody({
  collapsed = false,
  apiOk,
  environment,
  footer,
  headerAction,
}: {
  collapsed?: boolean;
  apiOk: boolean;
  environment: string;
  footer?: React.ReactNode;
  headerAction?: React.ReactNode;
}) {
  const pathname = usePathname();
  const item = ({ href, label, icon: Icon }: (typeof NAV)[number]) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        title={collapsed ? label : undefined}
        aria-label={collapsed ? label : undefined}
        aria-current={active ? "page" : undefined}
        className={itemClass(collapsed, active)}
      >
        <Icon
          size={17}
          strokeWidth={1.8}
          className={active ? "text-accent" : "text-faint"}
        />
        {!collapsed && label}
      </Link>
    );
  };

  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between px-3">
        <div className={collapsed ? "w-full" : ""}>
          <Logo collapsed={collapsed} />
        </div>
        {headerAction}
      </div>

      {/* Environment context — what you're looking at. Single env today,
          rendered as a chip, not a pretend selector. */}
      {!collapsed && (
        <div className="mx-3 mb-4 mt-1 flex items-center justify-between rounded-md border border-border bg-panel px-3 py-2">
          <span className="mono text-[13px] text-text">{environment}</span>
          <span className="mono text-[12px] text-faint">us-east-2</span>
        </div>
      )}

      <nav
        className="flex-1 space-y-0.5 overflow-y-auto px-2"
        aria-label="Primary"
      >
        {NAV.map(item)}
      </nav>

      <div className="space-y-0.5 border-t border-border p-2">
        {item(SETTINGS)}
        {footer}
        {/* Connection health */}
        <div
          className={`flex items-center gap-2.5 px-2.5 pb-1.5 pt-2 ${
            collapsed ? "justify-center" : ""
          }`}
          title={
            collapsed
              ? apiOk
                ? "API connected"
                : "API unreachable"
              : undefined
          }
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              apiOk ? "bg-healthy" : "bg-critical"
            }`}
            aria-hidden
          />
          {!collapsed && (
            <span className="text-[13px] text-muted">
              {apiOk ? "API connected" : "API unreachable"}
            </span>
          )}
        </div>
      </div>
    </>
  );
}

/** Desktop rail. Below the lg breakpoint MobileNav takes over. */
export default function Sidebar({
  collapsed,
  onToggle,
  apiOk,
  environment,
}: {
  collapsed: boolean;
  onToggle: () => void;
  apiOk: boolean;
  environment: string;
}) {
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  return (
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-nav transition-[width] duration-150 lg:flex ${
        collapsed ? "w-[60px]" : "w-[232px]"
      }`}
    >
      <NavBody
        collapsed={collapsed}
        apiOk={apiOk}
        environment={environment}
        footer={
          <button
            onClick={onToggle}
            title={label}
            aria-label={label}
            className={itemClass(collapsed)}
          >
            <Icon size={17} strokeWidth={1.8} className="text-faint" />
            {!collapsed && "Collapse"}
          </button>
        }
      />
    </aside>
  );
}

/** Phone and tablet drawer. A native modal dialog, so focus trapping, Esc
 *  and the inert background come from the browser. */
export function MobileNav({
  onClose,
  apiOk,
  environment,
}: {
  onClose: () => void;
  apiOk: boolean;
  environment: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const openedAt = useRef(pathname);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The rail replaces the drawer on wide screens; a hidden modal would
    // leave the page unclickable.
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && dialog?.close();
    wide.addEventListener("change", onWide);
    return () => wide.removeEventListener("change", onWide);
  }, []);

  useEffect(() => {
    if (pathname !== openedAt.current) ref.current?.close();
  }, [pathname]);

  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onClose={onClose}
      onClick={(e) => {
        const onLink = (e.target as HTMLElement).closest("a");
        if (e.target === ref.current || onLink) ref.current?.close();
      }}
      className="m-0 h-dvh max-h-none w-[min(300px,85vw)] max-w-none border-r border-border bg-nav text-text backdrop:bg-black/60"
    >
      <div className="flex h-full flex-col">
        <NavBody
          apiOk={apiOk}
          environment={environment}
          headerAction={
            <button
              onClick={() => ref.current?.close()}
              aria-label="Close menu"
              className="flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-text"
            >
              <X size={20} />
            </button>
          }
        />
      </div>
    </dialog>
  );
}
