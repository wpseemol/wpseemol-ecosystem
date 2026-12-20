import { LocateApp } from "@/components/locate-app";
import { LocateFaq } from "@/components/locate-faq";

export default function Home() {
  return <LocateApp faq={<LocateFaq />} />;
}
