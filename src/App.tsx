import { useCallback, useRef, useState } from 'react';
import { SchoolMapCanvas } from './components/SchoolMapCanvas';
import { CampusHUD } from './components/CampusHUD';
import type { AvatarInput } from './three/avatarWalk';

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [targetHour, setTargetHour] = useState<number>(12);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [overviewTrigger, setOverviewTrigger] = useState<number>(0);
  const [avatarMode, setAvatarMode] = useState<boolean>(false);
  const [nearbyId, setNearbyId] = useState<string | null>(null);
  const [nearSeat, setNearSeat] = useState<{ id: string; label: string } | null>(null);
  const [isSitting, setIsSitting] = useState<boolean>(false);
  const [sitSignal, setSitSignal] = useState<number>(0);
  const [zoomSignal, setZoomSignal] = useState<{ delta: number; seq: number }>({
    delta: 0,
    seq: 0,
  });

  const virtualInputRef = useRef<AvatarInput>({
    forward: 0,
    right: 0,
    turnYaw: 0,
    sprint: false,
    jump: false,
  });
  const compassDialRef = useRef<HTMLDivElement>(null);

  const handleSeatStatusChange = useCallback(
    (seat: { id: string; label: string } | null, sitting: boolean) => {
      setNearSeat(seat);
      setIsSitting(sitting);
    },
    []
  );

  const handleToggleSit = useCallback(() => {
    setSitSignal((c) => c + 1);
  }, []);

  const handleResetOverview = useCallback(() => {
    virtualInputRef.current = {
      forward: 0,
      right: 0,
      turnYaw: 0,
      sprint: false,
      jump: false,
    };
    setAvatarMode(false);
    setNearbyId(null);
    setNearSeat(null);
    setIsSitting(false);
    setSelectedId(null);
    setOverviewTrigger((c) => c + 1);
  }, []);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => !prev);
  }, []);

  const handleToggleAvatarMode = useCallback(() => {
    setAvatarMode((prev) => {
      const next = !prev;
      if (next) {
        setSelectedId(null);
      } else {
        virtualInputRef.current = {
          forward: 0,
          right: 0,
          turnYaw: 0,
          sprint: false,
          jump: false,
        };
        setNearbyId(null);
        setNearSeat(null);
        setIsSitting(false);
      }
      return next;
    });
  }, []);

  const handleSelectLocation = useCallback((id: string | null) => {
    if (id) {
      setAvatarMode(false);
      setNearbyId(null);
      setNearSeat(null);
      setIsSitting(false);
    }
    setSelectedId(id);
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoomSignal((prev) => ({ delta: -1, seq: prev.seq + 1 }));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomSignal((prev) => ({ delta: 1, seq: prev.seq + 1 }));
  }, []);

  return (
    <main
      className="relative h-screen w-screen overflow-hidden"
      data-avatar-mode={avatarMode ? 'on' : 'off'}
      data-avatar-sitting={isSitting ? 'true' : 'false'}
    >
      <SchoolMapCanvas
        selectedId={selectedId}
        targetHour={targetHour}
        showLabels={showLabels}
        overviewTrigger={overviewTrigger}
        avatarMode={avatarMode}
        sitSignal={sitSignal}
        zoomSignal={zoomSignal}
        virtualInputRef={virtualInputRef}
        compassDialRef={compassDialRef}
        onSelectLocation={handleSelectLocation}
        onNearbyLocationChange={setNearbyId}
        onSeatStatusChange={handleSeatStatusChange}
      />
      <CampusHUD
        selectedId={selectedId}
        targetHour={targetHour}
        showLabels={showLabels}
        avatarMode={avatarMode}
        nearbyId={nearbyId}
        nearSeat={nearSeat}
        isSitting={isSitting}
        virtualInputRef={virtualInputRef}
        compassDialRef={compassDialRef}
        onSelectLocation={handleSelectLocation}
        onChangeHour={setTargetHour}
        onToggleLabels={handleToggleLabels}
        onResetOverview={handleResetOverview}
        onToggleAvatarMode={handleToggleAvatarMode}
        onToggleSit={handleToggleSit}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
      />
    </main>
  );
}
