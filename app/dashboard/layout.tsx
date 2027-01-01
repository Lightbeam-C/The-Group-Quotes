import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | The Group",
  description: "Your personal quote stats, recent moments, and Group leaderboard",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
