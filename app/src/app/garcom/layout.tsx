import { WithLang } from "@/components/with-lang";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WithLang>{children}</WithLang>;
}
