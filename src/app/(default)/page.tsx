import type { Metadata } from "next";
import { LandingScreen } from "@/components/screens/landing-screen";

const description = "Plan projects, assign tasks, and review upcoming work in Daymark.";

export const metadata: Metadata = {
  description,
  alternates: { canonical: "./" },
  openGraph: { title: "Daymark workspace", description, type: "website", url: "./" },
  twitter: { card: "summary", title: "Daymark workspace", description },
};

export default function HomePage() {
  return <LandingScreen />;
}
