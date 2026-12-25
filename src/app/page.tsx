import { Header } from "@/components/layout/Header";
import { VoiceWorkspace } from "@/components/voice/VoiceWorkspace";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <VoiceWorkspace />
      </main>
    </div>
  );
}
