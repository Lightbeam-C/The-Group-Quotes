import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Add Quote | The Group",
  description: "Add a quote to The Group's list of quotes",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function AddQuoteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
