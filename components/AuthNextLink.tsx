"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { safeNext } from "../lib/auth-policy";

type Props = { href: string; children: ReactNode; className?: string };

function CarryDestination({ href, children, className }: Props) {
  const next = safeNext(useSearchParams().get("next"));
  return <Link href={next ? { pathname: href, query: { next } } : href} className={className}>{children}</Link>;
}

export default function AuthNextLink(props: Props) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <CarryDestination {...props} />
    </Suspense>
  );
}
