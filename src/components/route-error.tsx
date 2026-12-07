"use client";

import { useEffect } from "react";
import { Screen, secondaryButtonClass } from "@/components/screen";

export function RouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Screen title="Something went wrong" lede="This page could not be loaded.">
      <button type="button" className={secondaryButtonClass} onClick={() => retry()}>
        Try again
      </button>
    </Screen>
  );
}
