import FleetWorkspace from "@/components/fleet-workspace";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default function Home() {
  if (process.env.APP_ENV !== "demo") redirect("/login");
  return <FleetWorkspace />;
}
