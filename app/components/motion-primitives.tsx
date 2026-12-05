"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig, type Transition } from "motion/react";

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.85,
};

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 28,
};

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_EDITORIAL },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.15, ease: EASE_EDITORIAL },
  },
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.03,
    },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: EASE_EDITORIAL },
  },
};

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: ReactNode;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <motion.div
      className="mb-5 flex flex-wrap items-end justify-between gap-4"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
    >
      <div>
        <div className="eyebrow">
          <span aria-hidden="true" />
          {eyebrow}
        </div>
        <h1 className="m-0 text-[clamp(24px,2.4vw,30px)] leading-[1.22] font-bold tracking-[-0.03em] text-ink">
          {title}
        </h1>
        <p className="mt-1.5 mb-0 max-w-[600px] text-[13.5px] leading-[1.6] text-muted">
          {description}
        </p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </motion.div>
  );
}
