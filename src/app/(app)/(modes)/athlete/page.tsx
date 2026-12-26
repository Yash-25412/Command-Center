import HybridQuest from "@/components/athlete/HybridQuest";
import { loadAthleteState } from "@/app/actions/athlete";

export const metadata = {
  title: "Athlete // Hybrid Athlete Quest"
};

export const dynamic = "force-dynamic";

export default async function AthletePage() {
  const initialState = await loadAthleteState();
  return <HybridQuest initialState={initialState} />;
}
