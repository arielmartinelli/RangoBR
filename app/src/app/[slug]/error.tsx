"use client";

import { Oops } from "@/components/oops";

/** el cliente que escanea el QR mientras la base está caída */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <Oops error={error} retry={retry} guest />;
}
