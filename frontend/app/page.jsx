"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// La raíz lleva al panel de guías; el guard de sesión de /dashboard decide si
// continúa ahí o desvía al login.
export default function Home() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard");
  }, [router]);

  return null;
}
