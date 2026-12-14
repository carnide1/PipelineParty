"use client";

import type { ReactNode } from "react";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "@/contexts/AuthProvider";
import { AuthBoot } from "@/components/AuthBoot";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AuthBoot>{children}</AuthBoot>
      <Toaster position="top-center" />
    </AuthProvider>
  );
}
