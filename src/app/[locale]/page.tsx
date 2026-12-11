import type { Metadata } from "next";
import { LandingScreen } from "@/components/screens/landing-screen";

const englishDescription = "Plan projects, assign tasks, and review upcoming work in Daymark.";
const vietnameseDescription = "Lập kế hoạch dự án, phân công công việc và theo dõi việc sắp tới trong Daymark.";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const canonical = `${locale}/`;
  const description = locale === "vi" ? vietnameseDescription : englishDescription;

  return {
    description,
    alternates: { canonical },
    openGraph: { title: "Daymark workspace", description, type: "website", url: canonical },
    twitter: { card: "summary", title: "Daymark workspace", description },
  };
}

export default function LocalizedHomePage() {
  return <LandingScreen />;
}
