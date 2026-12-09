"use client";

import { AppRouteError } from "@/components/app-route-error";

export default function Error(props: { error: unknown; retry: () => void }) {
  return <AppRouteError {...props} label="Dashboard" />;
}
