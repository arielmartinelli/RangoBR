"use client";

import { Oops } from "@/components/oops";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <Oops error={error} retry={retry} />;
}
