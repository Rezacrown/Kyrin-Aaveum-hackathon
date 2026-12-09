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
    label: "Personal",
    items: [
      { id: "balance", href: "/balance", label: "Balance" },
      { id: "cards", href: "/cards", label: "Virtual Cards" },
      { id: "transactions", href: "/transactions", label: "Transactions" },
    ],
  },
  {
    id: "agents",
    label: "AI Agents",
    items: [
      { id: "agents", href: "/agents", label: "AI Agents", badge: "x402" },
    ],
  },
  {
    id: "merchant",
    label: "Merchant",
    collapsible: true,
    items: [
      { id: "merchant-overview", href: "/merchant", label: "Overview" },
      { id: "merchant-analytics", href: "/merchant/analytics", label: "Analytics" },
      { id: "merchant-charges", href: "/merchant/charges", label: "Payment Links" },
      { id: "merchant-developers", href: "/merchant/developers", label: "Developers" },
    ],
  },
];

export function getRouteBreadcrumb(pathname: string): {
  group: string;
  title: string;
} {
  if (pathname.startsWith("/overview")) return { group: "Workspace", title: "Overview" };
  if (pathname.startsWith("/balance") || pathname.startsWith("/wallet"))
    return { group: "Personal", title: "Balance" };
  if (pathname.startsWith("/cards/")) return { group: "Personal", title: "Card Details" };
  if (pathname.startsWith("/cards")) return { group: "Personal", title: "Virtual Cards" };
  if (pathname.startsWith("/transactions") || pathname.startsWith("/activity"))
    return { group: "Personal", title: "Transactions" };
  if (pathname.startsWith("/agents")) return { group: "AI Agents", title: "AI Agents (x402)" };
  if (pathname.startsWith("/merchant/analytics"))
    return { group: "Merchant", title: "Income Analytics" };
  if (pathname.startsWith("/merchant/charges"))
    return { group: "Merchant", title: "Payment Links" };
  if (pathname.startsWith("/merchant/developers"))
    return { group: "Merchant", title: "Developers & Webhooks" };
  if (pathname.startsWith("/merchant"))
    return { group: "Merchant", title: "Merchant Overview" };
  return { group: "Kyrin", title: "Dashboard" };
}
