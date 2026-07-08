import "./globals.css";
import AuthInit from "@/components/AuthInit";

export const metadata = {
  title: "Palam Connect | Civic Intelligence & Governance Platform",
  description: "Futuristic glassmorphism civic issue management Progressive Web App for MLA constituency Palam.",
  manifest: "/manifest.json",
  themeColor: "#090d16",
  appleWebAppCapable: "yes",
  appleWebAppStatusBarStyle: "black-translucent",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
        
        <AuthInit />

        {/* Real-time Dynamic Ambient Blurred Background Mesh Blobs */}
        <div className="bg-mesh bg-mesh-full">
          <div className="mesh-circle-1" />
          <div className="mesh-circle-2" />
          <div className="mesh-circle-3" />
        </div>

        {children}

      </body>
    </html>
  );
}
