"use client";

import type { ReactNode } from "react";

export function PageHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
}) {
    return (
        <div data-vp="page-header" className="page-header">
            <div>
                <h1>{title}</h1>
                {description && <p className="muted">{description}</p>}
            </div>
            {actions && (
                <div data-vp="page-actions" className="page-actions">
                    {actions}
                </div>
            )}
        </div>
    );
}
