import { AppShell } from "@/components/navigation/app-shell";

export default function Layout({ children }: { children: React.ReactNode }) {
    return <AppShell>{children}</AppShell>;
}
