import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  BarChart3,
  ChevronsUpDown,
  Database,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Moon,
  Sun,
  Users,
} from "lucide-react";
import type { AuthUser } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Avatar, Separator } from "@/components/ui/misc";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarLabel,
  SidebarMenu,
  SidebarProvider,
  SidebarTrigger,
  useIconOnly,
  useSidebar,
} from "@/components/ui/sidebar";

export const NAV = [
  {
    label: "Dashboard",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard },
      { to: "/analytics", label: "Visitors", icon: BarChart3 },
      { to: "/usage", label: "Database & storage", icon: Database },
    ],
  },
  {
    label: "Manage",
    items: [
      { to: "/users", label: "Users", icon: Users },
      { to: "/posts", label: "Social posts", icon: MessageSquare },
      { to: "/contacts", label: "Contact messages", icon: Mail },
      { to: "/ads", label: "Ads", icon: Megaphone },
    ],
  },
] as const;

const SITE_URL = import.meta.env.VITE_SITE_URL || "https://www.wpseemol.site";

function NavItem({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Users }) {
  const iconOnly = useIconOnly();
  const { setMobileOpen } = useSidebar();
  return (
    <li>
      <NavLink
        to={to}
        end={to === "/"}
        title={iconOnly ? label : undefined}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          cn(
            "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors",
            isActive ? "bg-brand-500/12 text-brand-ink" : "text-muted hover:bg-surface hover:text-body",
            iconOnly && "justify-center px-0",
          )
        }
      >
        <Icon className="size-4 shrink-0" />
        <SidebarLabel>{label}</SidebarLabel>
      </NavLink>
    </li>
  );
}

function Brand() {
  const iconOnly = useIconOnly();
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", iconOnly && "w-full justify-center")}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-600 font-display text-sm font-bold text-white">
        W
      </span>
      {iconOnly ? null : (
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-display text-sm font-semibold">wpseemol</span>
          <span className="block truncate font-mono text-2xs tracking-wider text-muted uppercase">Admin</span>
        </span>
      )}
    </div>
  );
}

function UserMenu({ user, onSignOut }: { user: AuthUser; onSignOut: () => void }) {
  const iconOnly = useIconOnly();
  const [theme, toggleTheme] = useTheme();
  const name = user.name || user.username || user.email;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors outline-none hover:bg-surface data-[state=open]:bg-surface",
          iconOnly && "justify-center",
        )}
      >
        <Avatar src={user.image} name={name} />
        {iconOnly ? null : (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium">{name}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <ChevronsUpDown className="size-4 text-muted" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel>
          <span className="block truncate font-medium">{name}</span>
          <span className="block truncate text-xs text-muted">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={toggleTheme}>
          {theme === "dark" ? <Sun /> : <Moon />}
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={SITE_URL} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            Open wpseemol.site
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSignOut} className="text-danger [&_svg]:text-danger">
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeButton() {
  const [theme, toggle] = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-body"
    >
      {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}

function currentTitle(pathname: string): string {
  for (const g of NAV) for (const i of g.items) if (i.to === pathname) return i.label;
  return "Admin";
}

export function AppShell({ user, onSignOut, children }: { user: AuthUser; onSignOut: () => void; children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <Brand />
        </SidebarHeader>
        <SidebarContent>
          {NAV.map((group) => (
            <div key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map((item) => (
                  <NavItem key={item.to} {...item} />
                ))}
              </SidebarMenu>
            </div>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <UserMenu user={user} onSignOut={onSignOut} />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-ink/85 px-3 backdrop-blur sm:px-5">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mx-1 h-5!" />
          <p className="truncate text-sm">
            <span className="text-muted">Admin</span>
            <span className="mx-1.5 text-muted">/</span>
            <span className="font-medium">{currentTitle(pathname)}</span>
          </p>
          <div className="ml-auto flex items-center gap-1">
            <ThemeButton />
          </div>
        </header>
        <main className="flex-1 px-3 py-5 sm:px-5 lg:px-8 lg:py-7">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Title row at the top of every page. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="mb-4 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
      {children}
    </p>
  );
}
