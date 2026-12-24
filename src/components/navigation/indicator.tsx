"use client";

import { motion, useReducedMotion } from "motion/react";
import { Tabs } from "radix-ui";

export const MotionTabList = motion.create(Tabs.List);

export function NavigationIndicator({
    layoutId,
    className,
}: {
    layoutId: string;
    className: string;
}) {
    const reduced = useReducedMotion();
    return (
        <motion.span
            aria-hidden
            layoutId={layoutId}
            className={className}
            transition={
                reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 440, damping: 37 }
            }
        />
    );
}
