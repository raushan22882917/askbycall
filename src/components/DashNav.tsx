"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon, type IconName } from "./Icon";

const PLACES: { href: string; name: string; icon: IconName; also?: string }[] = [
  { href: "/dashboard", name: "Overview", icon: "overview" },
  { href: "/dashboard/history", name: "Calls", icon: "calls" },
  { href: "/dashboard/to-call", name: "To call", icon: "todo", also: "/dashboard/calls" },
  { href: "/dashboard/reminders", name: "Reminders", icon: "reminders" },
  { href: "/dashboard/receptionist", name: "Receptionist", icon: "receptionist" },
];

export function DashNav({ reminders }: { reminders: number }) {
  const path = usePathname();
  return (
    <nav className="d-nav" aria-label="Dashboard">
      {PLACES.map(({ href, name, icon, also }) => {
        const here = href === "/dashboard" ? path === href : path.startsWith(href) || (!!also && path.startsWith(also));
        return (
          <Link key={href} href={href} aria-current={here ? "page" : undefined}>
            <Icon name={icon} />
            <span>{name}</span>
            {href.endsWith("reminders") && reminders > 0 && <b className="d-count">{reminders}<span className="sr"> open</span></b>}
          </Link>
        );
      })}
    </nav>
  );
}

/** New calls appear by themselves. Nothing is asked while the page is in the background. */
export function KeepFresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const look = () => {
      if (document.hidden || Date.now() - last < seconds * 1000) return;
      last = Date.now();
      router.refresh();
    };
    const timer = setInterval(look, 5000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [router, seconds]);
  return null;
}
