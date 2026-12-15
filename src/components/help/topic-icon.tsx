import {
    BookOpen,
    Box,
    Compass,
    Layers3,
    Network,
    Package,
    Server,
    Shield,
    type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
    "Getting started": Compass,
    Instances: Box,
    Networking: Network,
    Workspaces: Layers3,
    Infrastructure: Server,
    Deployment: Package,
    Administration: Shield,
};

export function TopicIcon({ topic }: { topic: string }) {
    const Icon = icons[topic] ?? BookOpen;
    return <Icon size={20} aria-hidden />;
}
