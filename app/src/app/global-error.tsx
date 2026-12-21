"use client";

import { Oops } from "@/components/oops";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0 }}><title>Rango</title><Oops error={error} retry={retry} guest /></body>
    </html>
  );
}
