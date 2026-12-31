import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In | The Group",
  description: "Sign in to The Group Quotes",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function LoginLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
