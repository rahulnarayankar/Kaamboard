"use client";

import { AppRouteError } from "@/components/app-route-error";

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <AppRouteError error={error} retry={retry} label="Account" />;
}
