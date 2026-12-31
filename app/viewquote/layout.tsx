import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "View Quote | The Group",
  description: "View, edit, or delete a quote from The Group archive",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function ViewQuoteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
