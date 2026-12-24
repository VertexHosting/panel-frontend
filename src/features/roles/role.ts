export type Role = {
    id: string;
    name: string;
    description: string | null;
    color_hex?: string | null;
    position: number;
    kind: string;
    permissions: string;
    instance_permissions: string;
};
