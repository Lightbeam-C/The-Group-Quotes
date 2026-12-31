import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign Up | The Group",
  description: "Sign up for The Group Quotes",
  icons: {
    icon: "/favicon.png?v=2",
  },
};

export default function SignupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
