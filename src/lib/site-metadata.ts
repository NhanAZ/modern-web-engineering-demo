import type { Metadata } from "next";
import { brandMarkUrl } from "@/lib/brand-assets";

export const siteMetadata: Metadata = {
  metadataBase: new URL("https://nhanaz.github.io/modern-web-engineering-demo/"),
  title: { default: "Daymark workspace", template: "%s | Daymark" },
  description: "Plan projects, assign tasks, and review upcoming work in Daymark.",
  applicationName: "Daymark",
  other: { "is-agentic-site-type": "app" },
  icons: { icon: [{ url: brandMarkUrl, type: "image/svg+xml", sizes: "any" }] },
  openGraph: {
    title: "Daymark workspace",
    description: "Plan projects, assign tasks, and review upcoming work in Daymark.",
    type: "website",
  },
};
