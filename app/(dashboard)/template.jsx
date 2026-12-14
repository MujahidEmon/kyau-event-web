"use client";

import { motion } from "motion/react";

/**
 * A template re-mounts on every navigation inside the dashboard, which is what
 * gives route changes a consistent entrance without remounting the shell.
 */
export default function DashboardTemplate({ children }) {
  return (
    <motion.div
      className="page-motion"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 280, damping: 30, mass: 0.7 }}
    >
      {children}
    </motion.div>
  );
}
