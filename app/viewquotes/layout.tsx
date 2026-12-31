import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "View Quotes | The Group",
  description: "View the list of The Group Quotes",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function ViewQuotesLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
