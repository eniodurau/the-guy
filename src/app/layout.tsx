import type { Metadata, Viewport } from "next";
import { Fraunces, Poppins } from "next/font/google";
import { AppProvider } from "@/lib/state";
import SW from "@/components/SW";
import "./layout.css";
import "./app.css";

// mesmas fontes do layout: Fraunces itálico (bem arredondado) nos títulos, Poppins no texto
const titulo = Fraunces({ subsets: ["latin"], style: "italic", axes: ["SOFT", "opsz"], variable: "--titulo", display: "swap" });
const texto = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--texto", display: "swap" });

export const metadata: Metadata = {
  title: "The Guy Beleza",
  description: "Beleza em Curitiba, com agenda aberta. Veja os horários livres e marque sozinha, no estúdio ou em casa.",
  applicationName: "The Guy",
  appleWebApp: { capable: true, title: "The Guy", statusBarStyle: "black" },
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
};
export const viewport: Viewport = { themeColor: "#14213D", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${texto.variable}`}>
      <body>
        <AppProvider>{children}</AppProvider>
        <SW />
      </body>
    </html>
  );
}
