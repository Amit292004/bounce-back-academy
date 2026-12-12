import type { Metadata, Viewport } from "next";
import Script from "next/script";
import MainLayoutWrapper from "@/components/layout/MainLayoutWrapper";
import { ThemeProvider } from "@/components/ThemeProvider";
import PWARegistration from "@/components/PWARegistration";
import { CartProvider } from "@/context/CartContext";
import CartDrawer from "@/components/cart/CartDrawer";
import CartToast from "@/components/cart/CartToast";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const defaultTitle = "Bounce Back Academy | Free NBSE Study Material for Classes 8 to 12";
  const defaultDesc = "Free NBSE study material for Classes 8 to 12, CUET, JEE & NEET. Read chapter notes, past question papers, and video lectures.";

  return {
    title: {
      default: defaultTitle,
      template: "%s | Bounce Back Academy",
    },
    description: defaultDesc,
    applicationName: "Bounce Back Academy",
    metadataBase: new URL("https://bouncebackacademy.vercel.app"),
    openGraph: {
      title: "Bounce Back Academy",
      description: defaultDesc,
      url: "https://bouncebackacademy.vercel.app",
      siteName: "Bounce Back Academy",
      images: [{ url: "/logo.png" }],
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      images: ["/logo.png"],
    },
    robots: {
      index: true,
      follow: true,
    },
    verification: {
      google: "RD88kClebuq3g0JxmGSaFloIen2rk_aCSH7ge3nSJwg",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Bounce Back Academy",
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f0" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": "https://bouncebackacademy.vercel.app/#website",
      "name": "Bounce Back Academy",
      "alternateName": ["Bounce Back", "BBA"],
      "url": "https://bouncebackacademy.vercel.app/",
      "potentialAction": {
        "@type": "SearchAction",
        "target": {
          "@type": "EntryPoint",
          "urlTemplate": "https://bouncebackacademy.vercel.app/notes?q={search_term_string}"
        },
        "query-input": "required name=search_term_string"
      }
    },
    {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      "@id": "https://bouncebackacademy.vercel.app/#organization",
      "name": "Bounce Back Academy",
      "alternateName": ["Bounce Back", "BBA"],
      "url": "https://bouncebackacademy.vercel.app/",
      "logo": "https://bouncebackacademy.vercel.app/logo.png",
      "image": "https://bouncebackacademy.vercel.app/logo.png",
      "description": "Free NBSE study material for Classes 8 to 12, CUET, JEE & NEET. Download question papers, notes, and watch video lectures by Amit Sharma.",
      "founder": {
        "@id": "https://bouncebackacademy.vercel.app/#founder"
      },
      "contactPoint": {
        "@type": "ContactPoint",
        "contactType": "customer support",
        "email": "bouncebackacademy.edu@gmail.com",
        "telephone": "+91-7628024274",
        "availableLanguage": ["English", "Hindi"]
      },
      "sameAs": [
        "https://wa.me/917628024274",
        "https://www.instagram.com/bouncebackacdemy",
        "https://www.youtube.com/@BounceBackAcademy",
        "https://www.linkedin.com/in/amit-sharma-142a26359/",
        "https://t.me/amit292004"
      ]
    },
    {
      "@context": "https://schema.org",
      "@type": "Person",
      "@id": "https://bouncebackacademy.vercel.app/#founder",
      "name": "Amit Sharma",
      "givenName": "Amit",
      "familyName": "Sharma",
      "jobTitle": "Founder & Educator",
      "image": "https://bouncebackacademy.vercel.app/amit-sharma.jpg",
      "telephone": "+91-7628024274",
      "email": "bouncebackacademy.edu@gmail.com",
      "url": "https://bouncebackacademy.vercel.app/contact",
      "worksFor": {
        "@id": "https://bouncebackacademy.vercel.app/#organization"
      },
      "sameAs": [
        "https://wa.me/917628024274",
        "https://www.instagram.com/bouncebackacdemy",
        "https://www.youtube.com/@BounceBackAcademy",
        "https://www.linkedin.com/in/amit-sharma-142a26359/",
        "https://t.me/amit292004"
      ]
    }
  ]).replace(/</g, '\\u003c');

  return (
    <html
      lang="en"
      className="dark"
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {/* Theme init: Obsidian Dark default, switches immediately if Light was saved */}
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('bba-theme');var root=document.documentElement;if(t==='light'){root.classList.remove('dark');root.classList.add('light');root.setAttribute('data-theme','light')}else{root.classList.add('dark');root.classList.remove('light');root.setAttribute('data-theme','dark')}}catch(e){}})();`,
          }}
        />
        <script
          id="json-ld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
        <ThemeProvider>
          <CartProvider>
            <PWARegistration />
            <MainLayoutWrapper>{children}</MainLayoutWrapper>
            <CartDrawer />
            <CartToast />
          </CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
