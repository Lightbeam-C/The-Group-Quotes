import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin Dashboard | The Group",
  description: "Manage admin permissions, restore deleted or edited quotes, and oversee QOTM honors",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
