import { notFound } from "next/navigation";
import Showcase from "@/components/showcase";

export default function LocalizedUiShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Showcase />;
}
