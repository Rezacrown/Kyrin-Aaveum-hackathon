import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { Providers } from "../providers";
import "./starter.css";

export default function StarterLayout({ children }: { children: ReactNode }) {
  return (
    <div className="starter-theme min-h-screen bg-[#0e0f12] text-[#f4f4f4]">
      <Providers>
        <Header />
        {children}
      </Providers>
    </div>
  );
}
