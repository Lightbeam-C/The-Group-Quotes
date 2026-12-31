import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile | The Group",
  description: "Manage your display name and quote attribution settings",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function ProfileLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
