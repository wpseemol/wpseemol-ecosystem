import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { PanelLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui-style Sidebar on our tokens. Desktop: fixed rail that collapses to
 * icons (remembered in localStorage). Phones (< md): slide-in sheet.
 */

const STORAGE_KEY = "admin-sidebar";

type SidebarState = {
  collapsed: boolean;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  toggle: () => void;
};

const SidebarContext = createContext<SidebarState | null>(null);
/** True inside the phone sheet — items always show their labels there. */
const MobileContext = createContext(false);

/** Collapsed to icons (desktop rail only). */
function useIconOnly() {
  const { collapsed } = useSidebar();
  return collapsed && !useContext(MobileContext);
}

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error("useSidebar must be used inside <SidebarProvider>");
  return ctx;
}

function isDesktop() {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
}

function SidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === "collapsed");
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggle = useCallback(() => {
    if (!isDesktop()) {
      setMobileOpen((o) => !o);
      return;
    }
    setCollapsed((c) => {
      localStorage.setItem(STORAGE_KEY, c ? "expanded" : "collapsed");
      return !c;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "b" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const value = useMemo(() => ({ collapsed, mobileOpen, setMobileOpen, toggle }), [collapsed, mobileOpen, toggle]);
  return (
    <SidebarContext.Provider value={value}>
      <div data-slot="sidebar-wrapper" data-collapsed={collapsed} className="group/sidebar flex min-h-svh w-full">
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

function Sidebar({ children }: { children: ReactNode }) {
  const { collapsed, mobileOpen, setMobileOpen } = useSidebar();
  return (
    <>
      <div
        aria-hidden
        className={cn("hidden shrink-0 transition-[width] duration-200 md:block", collapsed ? "w-16" : "w-64")}
      />
      <aside
        data-slot="sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-elev transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        {children}
      </aside>
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-1000 bg-black/50 backdrop-blur-sm data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 md:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-1000 flex w-72 max-w-[85vw] flex-col border-r border-line bg-elev shadow-2xl data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left md:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <DialogPrimitive.Close className="absolute top-3.5 right-3 grid size-8 place-items-center rounded-lg text-muted hover:bg-surface hover:text-body">
              <X className="size-4" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
            <MobileContext.Provider value>
              <div className="flex min-h-0 flex-1 flex-col">{children}</div>
            </MobileContext.Provider>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-header" className={cn("flex h-14 shrink-0 items-center gap-2 border-b border-line px-3", className)} {...props} />;
}

function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-content" className={cn("flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden p-2 [scrollbar-width:thin]", className)} {...props} />;
}

function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-footer" className={cn("shrink-0 border-t border-line p-2", className)} {...props} />;
}

function SidebarGroupLabel({ className, ...props }: ComponentProps<"p">) {
  const iconOnly = useIconOnly();
  return (
    <p
      data-slot="sidebar-group-label"
      className={cn(
        "px-2.5 pt-3 pb-1 font-mono text-2xs tracking-wider text-muted uppercase",
        iconOnly && "invisible h-3 p-0",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return <ul data-slot="sidebar-menu" className={cn("flex flex-col gap-0.5", className)} {...props} />;
}

/** Hides its text when the rail is collapsed (icons stay). */
function SidebarLabel({ children }: { children: ReactNode }) {
  const iconOnly = useIconOnly();
  return <span className={cn("truncate", iconOnly && "sr-only")}>{children}</span>;
}

function SidebarTrigger({ className }: { className?: string }) {
  const { toggle } = useSidebar();
  return (
    <button
      type="button"
      onClick={toggle}
      title="Toggle sidebar (Ctrl+B)"
      className={cn("grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-body", className)}
    >
      <PanelLeft className="size-4" />
      <span className="sr-only">Toggle sidebar</span>
    </button>
  );
}

function SidebarInset({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="sidebar-inset" className={cn("flex min-w-0 flex-1 flex-col", className)} {...props} />;
}

export {
  useIconOnly,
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
};
