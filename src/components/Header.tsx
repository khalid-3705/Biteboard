"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { cn, formatINR, initials } from "@/lib/format";
import type { AuthUser } from "@/lib/types";
import { useCart } from "./CartProvider";
import {
  BagIcon,
  ChevronDownIcon,
  LogOutIcon,
  MenuIcon,
  PencilIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldCheckIcon,
  XIcon,
} from "./Icons";
import { Logo } from "./Logo";
import { useToast } from "./ToastProvider";

function NavLink({
  href,
  active,
  children,
  onClick,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
        active ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:bg-white/70 hover:text-ink"
      )}
    >
      {children}
    </Link>
  );
}

export function Header({ user }: { user: AuthUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { count, subtotal, hydrated } = useCart();
  const { toast } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const userMenuRef = useRef<HTMLDivElement>(null);

  const closeMenus = () => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  };

  useEffect(() => {
    if (!userMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [userMenuOpen]);

  const isHome = pathname === "/";
  const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/signup");
  const showSearch = !isHome && !isAuthPage;

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    setMobileOpen(false);
    router.push(q ? `/?q=${encodeURIComponent(q)}#discover` : "/#discover");
  }

  async function handleLogout() {
    setUserMenuOpen(false);
    setMobileOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // even if the request fails, send the user home; cookie will be retried next time
    }
    toast("You've been logged out. See you soon!", "info");
    router.push("/");
    router.refresh();
  }

  const loginHref = `/login${isHome || isAuthPage ? "" : `?next=${encodeURIComponent(pathname)}`}`;
  const signupHref = `/signup${isHome || isAuthPage ? "" : `?next=${encodeURIComponent(pathname)}`}`;

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-cream/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center gap-2 sm:gap-3 lg:h-[72px]">
        <Logo onClick={closeMenus} />

        {showSearch && (
          <form onSubmit={handleSearch} role="search" className="ml-4 hidden max-w-sm flex-1 md:block">
            <label className="relative block">
              <span className="sr-only">Search restaurants or dishes</span>
              <SearchIcon
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search restaurants or dishes…"
                className="h-11 w-full rounded-full border border-line bg-white pl-11 pr-4 text-sm outline-none transition-colors placeholder:text-muted/80 focus:border-flame"
              />
            </label>
          </form>
        )}

        <div className="flex-1" />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          <NavLink href="/" active={pathname === "/"} onClick={closeMenus}>
            Discover
          </NavLink>
          {user && (
            <NavLink href="/orders" active={pathname.startsWith("/orders")} onClick={closeMenus}>
              My orders
            </NavLink>
          )}
          {user && (
            <NavLink href="/account" active={pathname.startsWith("/account")} onClick={closeMenus}>
              My reviews
            </NavLink>
          )}
        </nav>

        <div className="mx-1 hidden h-6 w-px bg-line lg:block" />

        <Link
          href="/cart"
          onClick={closeMenus}
          className="relative inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-3.5 text-sm font-semibold transition-colors hover:border-flame/50"
          aria-label={hydrated && count > 0 ? `Cart, ${count} items, ${formatINR(subtotal)}` : "Cart"}
        >
          <BagIcon size={20} />
          <span className="hidden sm:inline">
            {hydrated && count > 0 ? formatINR(subtotal) : "Cart"}
          </span>
          {hydrated && count > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-flame px-1 text-[11px] font-bold text-white">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Link>

        {user ? (
          <div className="relative hidden lg:block" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm font-semibold transition-colors hover:border-flame/50"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                {initials(user.name)}
              </span>
              <span className="max-w-[110px] truncate">{user.name.split(" ")[0]}</span>
              <ChevronDownIcon
                size={16}
                className={cn("text-muted transition-transform", userMenuOpen && "rotate-180")}
              />
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="animate-pop absolute right-0 top-[calc(100%+10px)] w-64 overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-pop)]"
              >
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate text-sm font-bold text-ink">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
                <div className="p-1.5">
                  <MenuLink href="/orders" icon={<ReceiptIcon size={18} />} onClick={closeMenus}>
                    My orders
                  </MenuLink>
                  <MenuLink href="/account" icon={<PencilIcon size={18} />} onClick={closeMenus}>
                    My reviews & profile
                  </MenuLink>
                  {user.role === "admin" && (
                    <MenuLink href="/admin" icon={<ShieldCheckIcon size={18} />} onClick={closeMenus}>
                      Moderation
                    </MenuLink>
                  )}
                </div>
                <div className="border-t border-line p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
                  >
                    <LogOutIcon size={18} />
                    Log out
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="hidden items-center gap-1.5 lg:flex">
            <Link
              href={loginHref}
              onClick={closeMenus}
              className="inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold text-ink-soft transition-colors hover:bg-white hover:text-ink"
            >
              Log in
            </Link>
            <Link
              href={signupHref}
              onClick={closeMenus}
              className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-flame"
            >
              Sign up
            </Link>
          </div>
        )}

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-ink lg:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          {mobileOpen ? <XIcon size={22} /> : <MenuIcon size={22} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-nav" className="animate-fade-in border-t border-line bg-white lg:hidden">
          <div className="container-page space-y-4 py-5">
            <form onSubmit={handleSearch} role="search">
              <label className="relative block">
                <span className="sr-only">Search restaurants or dishes</span>
                <SearchIcon
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search restaurants or dishes…"
                  className="h-12 w-full rounded-full border border-line bg-cream pl-11 pr-4 text-sm outline-none focus:border-flame"
                />
              </label>
            </form>

            {user && (
              <div className="flex items-center gap-3 rounded-2xl bg-cream p-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
                  {initials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              </div>
            )}

            <nav className="grid gap-1" aria-label="Mobile">
              <MobileLink href="/" onClick={closeMenus}>
                Discover restaurants
              </MobileLink>
              {user && (
                <MobileLink href="/orders" onClick={closeMenus}>
                  My orders
                </MobileLink>
              )}
              {user && (
                <MobileLink href="/account" onClick={closeMenus}>
                  My reviews & profile
                </MobileLink>
              )}
              {user?.role === "admin" && (
                <MobileLink href="/admin" onClick={closeMenus}>
                  Moderation
                </MobileLink>
              )}
              <MobileLink href="/cart" onClick={closeMenus}>
                Cart{hydrated && count > 0 ? ` · ${count} items` : ""}
              </MobileLink>
            </nav>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-line px-5 py-3 text-sm font-semibold text-danger"
              >
                <LogOutIcon size={18} />
                Log out
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  href={loginHref}
                  onClick={closeMenus}
                  className="inline-flex h-12 items-center justify-center rounded-full border border-line text-sm font-semibold text-ink"
                >
                  Log in
                </Link>
                <Link
                  href={signupHref}
                  onClick={closeMenus}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: ReactNode;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:bg-cream hover:text-ink"
    >
      <span className="text-muted">{icon}</span>
      {children}
    </Link>
  );
}

function MobileLink({
  href,
  children,
  onClick,
}: {
  href: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="rounded-xl px-3 py-3 text-[15px] font-semibold text-ink transition-colors hover:bg-cream"
    >
      {children}
    </Link>
  );
}
