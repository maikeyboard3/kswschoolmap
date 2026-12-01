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

  const virtualInputRef = useRef<AvatarInput>({
    forward: 0,
    right: 0,
    turnYaw: 0,
    sprint: false,
    jump: false,
  });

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
      }
      return next;
    });
  }, []);

  const handleSelectLocation = useCallback((id: string | null) => {
    if (id) {
      setAvatarMode(false);
      setNearbyId(null);
    }
    setSelectedId(id);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden" data-avatar-mode={avatarMode ? 'on' : 'off'}>
      <SchoolMapCanvas
        selectedId={selectedId}
        targetHour={targetHour}
        showLabels={showLabels}
        overviewTrigger={overviewTrigger}
        avatarMode={avatarMode}
        virtualInputRef={virtualInputRef}
        onSelectLocation={handleSelectLocation}
        onNearbyLocationChange={setNearbyId}
      />
      <CampusHUD
        selectedId={selectedId}
        targetHour={targetHour}
        showLabels={showLabels}
        avatarMode={avatarMode}
        nearbyId={nearbyId}
        virtualInputRef={virtualInputRef}
        onSelectLocation={handleSelectLocation}
        onChangeHour={setTargetHour}
        onToggleLabels={handleToggleLabels}
        onResetOverview={handleResetOverview}
        onToggleAvatarMode={handleToggleAvatarMode}
      />
    </main>
  );
}
