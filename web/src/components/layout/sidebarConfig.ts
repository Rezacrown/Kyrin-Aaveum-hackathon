export interface SidebarNavItem {
  id: string;
  href: string;
  label: string;
  badge?: string;
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  collapsible?: boolean;
  items: SidebarNavItem[];
}

export const SIDEBAR_GROUPS: SidebarNavGroup[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "overview", href: "/overview", label: "Overview" },
    ],
  },
  {
    id: "personal",
    label: "Personal & Cards",
    items: [
      { id: "treasury", href: "/wallet", label: "Treasury" },
      { id: "cards", href: "/cards", label: "Virtual Cards" },
      { id: "activity", href: "/activity", label: "Money Flow" },
    ],
  },
  {
    id: "agents",
    label: "AI Agents",
    items: [
      { id: "agents", href: "/agents", label: "Agent Fleet", badge: "x402" },
    ],
  },
  {
    id: "merchant",
    label: "Merchant",
    collapsible: true,
    items: [
      { id: "merchant-overview", href: "/merchant", label: "Overview & Profile" },
      { id: "merchant-charges", href: "/merchant/charges", label: "Charges & Links" },
      { id: "merchant-developers", href: "/merchant/developers", label: "API & Webhooks" },
    ],
  },
];

export function getRouteBreadcrumb(pathname: string): {
  group: string;
  title: string;
} {
  if (pathname.startsWith("/overview")) return { group: "Workspace", title: "Overview" };
  if (pathname.startsWith("/wallet")) return { group: "Personal & Cards", title: "Treasury" };
  if (pathname.startsWith("/cards/")) return { group: "Personal & Cards", title: "Card Details" };
  if (pathname.startsWith("/cards")) return { group: "Personal & Cards", title: "Virtual Cards" };
  if (pathname.startsWith("/activity")) return { group: "Personal & Cards", title: "Money Flow" };
  if (pathname.startsWith("/agents")) return { group: "AI Agents", title: "Agent Fleet (x402)" };
  if (pathname.startsWith("/merchant/charges"))
    return { group: "Merchant", title: "Charges & Payment Links" };
  if (pathname.startsWith("/merchant/developers"))
    return { group: "Merchant", title: "API Keys & Webhooks" };
  if (pathname.startsWith("/merchant"))
    return { group: "Merchant", title: "Merchant Overview" };
  return { group: "Kyrin", title: "Dashboard" };
}
