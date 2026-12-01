import { useEffect, useState, type MutableRefObject } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  Compass,
  Eye,
  EyeOff,
  Footprints,
  MapPin,
  Moon,
  RotateCcw,
  RotateCw,
  Sun,
  Sunrise,
  Sunset,
  X,
  Zap,
} from 'lucide-react';
import {
  CAMPUS_LOCATIONS,
  ZONE_META,
  computeTimeOfDayState,
  formatThaiTime,
  type ZoneId,
} from '../data/campusLocations';
import type { AvatarInput } from '../three/avatarWalk';

interface CampusHUDProps {
  selectedId: string | null;
  targetHour: number;
  showLabels: boolean;
  avatarMode: boolean;
  nearbyId: string | null;
  virtualInputRef: MutableRefObject<AvatarInput>;
  onSelectLocation: (id: string | null) => void;
  onChangeHour: (hour: number) => void;
  onToggleLabels: () => void;
  onResetOverview: () => void;
  onToggleAvatarMode: () => void;
}

const ZONE_ORDER: ZoneId[] = ['front', 'center', 'west', 'east'];

const TIME_PRESETS = [
  { label: 'เช้า', hour: 7.5, icon: Sunrise },
  { label: 'กลางวัน', hour: 12, icon: Sun },
  { label: 'เย็น', hour: 17.75, icon: Sunset },
  { label: 'กลางคืน', hour: 20.5, icon: Moon },
];

export function CampusHUD({
  selectedId,
  targetHour,
  showLabels,
  avatarMode,
  nearbyId,
  virtualInputRef,
  onSelectLocation,
  onChangeHour,
  onToggleLabels,
  onResetOverview,
  onToggleAvatarMode,
}: CampusHUDProps) {
  const [menuOpen, setMenuOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [activeZoneFilter, setActiveZoneFilter] = useState<ZoneId | 'all'>('all');
  const [sprintActive, setSprintActive] = useState<boolean>(false);

  useEffect(() => {
    if (!avatarMode) {
      setSprintActive(false);
    } else if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMenuOpen(false);
    }
  }, [avatarMode]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMenuOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const tod = computeTimeOfDayState(targetHour);
  const isNight = tod.nightFactor > 0.55;

  const selectedLocation = selectedId
    ? CAMPUS_LOCATIONS.find((l) => l.id === selectedId) ?? null
    : null;

  const nearbyLocation = nearbyId
    ? CAMPUS_LOCATIONS.find((l) => l.id === nearbyId) ?? null
    : null;

  const selectedIdx = selectedLocation
    ? CAMPUS_LOCATIONS.findIndex((l) => l.id === selectedLocation.id)
    : -1;

  const handleStep = (delta: number) => {
    if (CAMPUS_LOCATIONS.length === 0) return;
    const nextIdx =
      selectedIdx === -1
        ? 0
        : (selectedIdx + delta + CAMPUS_LOCATIONS.length) % CAMPUS_LOCATIONS.length;
    onSelectLocation(CAMPUS_LOCATIONS[nextIdx].id);
  };

  const setVirtualAxis = (
    field: 'forward' | 'right' | 'turnYaw',
    value: number
  ) => {
    virtualInputRef.current[field] = value;
    window.dispatchEvent(new Event('campus-avatar-input'));
  };

  const handleToggleSprint = () => {
    setSprintActive((prev) => {
      const next = !prev;
      virtualInputRef.current.sprint = next;
      window.dispatchEvent(new Event('campus-avatar-input'));
      return next;
    });
  };

  const handleTriggerJump = () => {
    virtualInputRef.current.jump = true;
    window.dispatchEvent(new Event('campus-avatar-input'));
  };

  // Surface colors without backdrop-filter so WebGL rendering stays fast
  const panelSurface = isNight
    ? 'bg-slate-900/95 border-slate-700 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900';
  const mutedText = isNight ? 'text-slate-400' : 'text-slate-500';
  const subtleDivider = isNight ? 'border-slate-800' : 'border-slate-100';

  const visibleZones =
    activeZoneFilter === 'all' ? ZONE_ORDER : [activeZoneFilter];

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: School Title + Overview/Label/Avatar Actions */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <header
          className={`pointer-events-auto flex min-w-0 items-center gap-2.5 rounded-2xl border px-3 py-2 shadow-lg transition-colors sm:gap-4 sm:px-4 sm:py-2.5 ${panelSurface}`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm sm:h-10 sm:w-10">
            <Compass className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display truncate text-sm font-bold leading-tight sm:text-lg">
              โรงเรียนโคกสะอาดวิทยาคม
            </h1>
            <p className={`truncate text-[11px] sm:text-xs ${mutedText}`}>
              แผนที่โรงเรียน 3 มิติ · อ.โนนคูณ จ.ศรีสะเกษ
            </p>
          </div>
          <div className={`ml-2 hidden items-center gap-2 border-l pl-3 sm:flex ${subtleDivider}`}>
            <button
              type="button"
              onClick={onResetOverview}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                isNight
                  ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ภาพรวม</span>
            </button>
            <button
              type="button"
              onClick={onToggleLabels}
              aria-pressed={showLabels}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                showLabels
                  ? 'bg-sky-600 text-white hover:bg-sky-500'
                  : isNight
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {showLabels ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              <span>{showLabels ? 'ซ่อนป้ายชื่อ' : 'แสดงป้ายชื่อ'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleAvatarMode}
              aria-pressed={avatarMode}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                avatarMode
                  ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-500'
                  : 'bg-amber-500 text-white shadow-sm hover:bg-amber-600'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" />
              <span>{avatarMode ? 'ออกโหมดอวตาร์' : 'เดินสำรวจ 360°'}</span>
            </button>
          </div>
        </header>

        {/* Mobile quick controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:hidden">
          <button
            type="button"
            onClick={onToggleAvatarMode}
            aria-pressed={avatarMode}
            aria-label={avatarMode ? 'ออกจากโหมดอวตาร์' : 'เดินสำรวจด้วยตัวละครอวตาร์ 360 องศา'}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-md ${
              avatarMode ? 'border-emerald-500 bg-emerald-600 text-white' : panelSurface
            }`}
          >
            <Footprints className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onResetOverview}
            aria-label="มุมมองภาพรวมโรงเรียน"
            className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-md ${panelSurface}`}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleLabels}
            aria-label={showLabels ? 'ซ่อนป้ายชื่ออาคาร' : 'แสดงป้ายชื่ออาคาร'}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-md ${panelSurface}`}
          >
            {showLabels ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Middle Row: Left Building Directory Menu + Right Day/Night Time Bar */}
      <div className="my-3 flex flex-1 items-center justify-between gap-4 overflow-hidden">
        {/* LEFT MENU: Building Selector */}
        <aside
          aria-label="เมนูเลือกดูอาคารและสถานที่"
          className="pointer-events-auto flex max-h-full items-start"
        >
          {menuOpen ? (
            <nav
              className={`flex max-h-[calc(100vh-11rem)] w-64 flex-col rounded-2xl border shadow-xl transition-colors ${panelSurface}`}
            >
              <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${subtleDivider}`}>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-amber-500" />
                  <span className="font-display text-sm font-semibold">
                    สถานที่ภายในโรงเรียน
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="พับเมนูด้านซ้าย"
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                    isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              {/* Zone Filter Tabs */}
              <div className={`grid grid-cols-5 gap-1 border-b p-1.5 ${subtleDivider}`}>
                <button
                  type="button"
                  onClick={() => setActiveZoneFilter('all')}
                  className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                    activeZoneFilter === 'all'
                      ? 'bg-amber-500 text-white'
                      : isNight
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ทั้งหมด
                </button>
                {(
                  [
                    ['front', 'หน้า'],
                    ['center', 'กลาง'],
                    ['west', 'ซ้าย'],
                    ['east', 'ขวา'],
                  ] as const
                ).map(([zId, zLabel]) => (
                  <button
                    key={zId}
                    type="button"
                    onClick={() => setActiveZoneFilter(zId)}
                    className={`rounded-md py-1 text-[11px] font-medium transition-colors ${
                      activeZoneFilter === zId
                        ? 'bg-amber-500 text-white'
                        : isNight
                          ? 'text-slate-300 hover:bg-slate-800'
                          : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {zLabel}
                  </button>
                ))}
              </div>

              {/* Scrollable List of Buildings */}
              <div className="campus-scroll flex-1 overflow-y-auto px-2 py-2">
                {visibleZones.map((zone) => {
                  const items = CAMPUS_LOCATIONS.filter((l) => l.zone === zone);
                  return (
                    <div key={zone} className="mb-2.5 last:mb-0">
                      <div
                        className={`px-2 py-1 text-[11px] font-semibold ${mutedText}`}
                      >
                        {ZONE_META[zone].label}
                      </div>
                      <ul className="space-y-0.5">
                        {items.map((loc) => {
                          const isSel = selectedId === loc.id;
                          return (
                            <li key={loc.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectLocation(loc.id);
                                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                                    setMenuOpen(false);
                                  }
                                }}
                                aria-current={isSel ? 'location' : undefined}
                                className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                                  isSel
                                    ? 'bg-amber-500 font-semibold text-white shadow-sm'
                                    : isNight
                                      ? 'text-slate-200 hover:bg-slate-800'
                                      : 'text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <span className="truncate">{loc.shortName}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </nav>
          ) : (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="เปิดเมนูสถานที่ด้านซ้าย"
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold shadow-lg transition-colors ${panelSurface}`}
            >
              <MapPin className="h-4 w-4 text-amber-500" />
              <span className="hidden sm:inline">รายชื่ออาคาร</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </aside>

        {/* RIGHT PANEL: Day / Night Time Slider & Presets */}
        <section
          aria-label="แถบปรับเวลากลางวันและกลางคืน"
          className={`pointer-events-auto w-40 flex-col gap-2.5 rounded-2xl border p-2.5 shadow-xl transition-colors sm:w-48 sm:gap-3 sm:p-3.5 ${
            menuOpen || avatarMode ? 'hidden sm:flex' : 'flex'
          } ${panelSurface}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {isNight ? (
                <Moon className="h-4 w-4 text-amber-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
              <span className="font-display text-xs font-semibold">
                {tod.label}
              </span>
            </div>
            <span
              data-testid="time-display"
              className="tabular-nums text-xs font-semibold text-amber-500"
            >
              {formatThaiTime(targetHour)}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="time-of-day-slider" className="sr-only">
              ปรับเวลา กลางวัน-กลางคืน
            </label>
            <input
              id="time-of-day-slider"
              type="range"
              min={6}
              max={22}
              step={0.25}
              value={targetHour}
              onChange={(e) => onChangeHour(parseFloat(e.target.value))}
              className="h-2 w-full cursor-pointer accent-amber-500"
            />
            <div className={`flex justify-between text-[10px] tabular-nums ${mutedText}`}>
              <span>06:00</span>
              <span>12:00</span>
              <span>22:00</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {TIME_PRESETS.map((preset) => {
              const Icon = preset.icon;
              const isActive = Math.abs(targetHour - preset.hour) < 0.6;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeHour(preset.hour)}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-500 ${
                    isActive
                      ? 'bg-amber-500 text-white shadow-sm'
                      : isNight
                        ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Row: Selected Building Info Card OR Avatar Walk Controls & Nearby Indicator */}
      <div
        className={`flex gap-2.5 ${
          avatarMode
            ? 'flex-col md:flex-row md:items-end md:justify-between'
            : 'items-end justify-between'
        }`}
      >
        <div className={avatarMode ? 'hidden xl:block xl:w-36' : 'hidden w-44 lg:block'} />

        <div className="flex flex-1 justify-center">
          {avatarMode ? (
            <div
              data-testid="avatar-mode-banner"
              className={`pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border px-3 py-1.5 text-xs shadow-lg sm:gap-2.5 sm:px-4 sm:py-2 ${panelSurface}`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-emerald-600">
                <Footprints className="h-4 w-4" />
                <span>โหมดอวตาร์ 360°</span>
              </div>
              {nearbyLocation && (
                <div className={`flex items-center gap-1.5 border-l pl-2 sm:gap-2 sm:pl-2.5 ${subtleDivider}`}>
                  <span className={`hidden sm:inline ${mutedText}`}>ใกล้สถานที่:</span>
                  <span className="font-semibold">{nearbyLocation.shortName}</span>
                  <button
                    type="button"
                    onClick={() => onSelectLocation(nearbyLocation.id)}
                    className="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-600"
                  >
                    ดูข้อมูล
                  </button>
                </div>
              )}
              <span className={`hidden lg:inline ${mutedText}`}>
                · W A S D / ลูกศร เดิน · Shift วิ่งเร็ว · Spacebar กระโดด · Q / E หรือลากเมาส์หมุน 360°
              </span>
            </div>
          ) : selectedLocation ? (
            <div
              data-testid="selected-location-card"
              className={`pointer-events-auto flex w-full max-w-xl flex-col gap-2 rounded-2xl border px-3.5 py-2.5 shadow-xl transition-colors sm:px-4 sm:py-3 ${panelSurface}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className={`text-[11px] font-medium ${mutedText}`}>
                    {selectedLocation.zoneLabel}
                  </div>
                  <h2 className="font-display truncate text-sm font-bold sm:text-base">
                    {selectedLocation.name}
                  </h2>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    aria-label="สถานที่ก่อนหน้า"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    aria-label="สถานที่ถัดไป"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                    }`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLocation(null)}
                    aria-label="ปิดรายละเอียดอาคาร"
                    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                      isNight ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                    }`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                {selectedLocation.description}
              </p>
            </div>
          ) : (
            <div
              className={`pointer-events-auto rounded-xl border px-3 py-1.5 text-center text-[11px] shadow-sm sm:px-3.5 sm:text-xs ${panelSurface}`}
            >
              <span className={`hidden sm:inline ${mutedText}`}>
                ลากเมาส์เพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกขวาเพื่อเลื่อนมุมมอง · คลิกที่ป้ายชื่อหรือตัวอาคารเพื่อซูมเข้าดู
              </span>
              <span className={`sm:hidden ${mutedText}`}>
                แตะลากเพื่อหมุน 360° · จีบนิ้วเพื่อซูม · แตะอาคารเพื่อดูข้อมูล
              </span>
            </div>
          )}
        </div>

        {/* On-Screen 360° Avatar Sprint, Jump & D-Pad Controls (Desktop + Mobile) */}
        {avatarMode ? (
          <div className="flex w-full items-end justify-between gap-2.5 md:w-auto md:justify-end">
            {/* Sprint Toggle + Jump Action Buttons */}
            <div
              aria-label="ปุ่มวิ่งเร็วและกระโดด"
              className={`pointer-events-auto flex flex-col gap-1.5 rounded-2xl border p-2 shadow-xl touch-none select-none ${panelSurface}`}
            >
              <button
                type="button"
                aria-pressed={sprintActive}
                aria-label={sprintActive ? 'ปิดโหมดวิ่งเร็ว' : 'เปิดโหมดวิ่งเร็ว'}
                onClick={handleToggleSprint}
                className={`flex h-10 min-w-[96px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors sm:h-9 ${
                  sprintActive
                    ? 'bg-orange-500 text-white shadow-sm hover:bg-orange-600'
                    : isNight
                      ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span>{sprintActive ? 'กำลังวิ่งเร็ว' : 'วิ่งเร็ว'}</span>
              </button>
              <button
                type="button"
                aria-label="กระโดด"
                onPointerDown={handleTriggerJump}
                className="flex h-10 min-w-[96px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-sky-500 active:bg-sky-700 sm:h-9"
              >
                <ChevronsUp className="h-4 w-4 shrink-0" />
                <span>กระโดด</span>
              </button>
            </div>

            {/* 3x2 Walk & 360° Rotate D-Pad */}
            <section
              aria-label="แผงควบคุมการเดินของอวตาร์"
              className={`pointer-events-auto grid grid-cols-3 gap-1.5 rounded-2xl border p-2 shadow-xl touch-none select-none ${panelSurface}`}
            >
              <button
                type="button"
                aria-label="หมุนมุมมอง 360 องศาไปทางซ้าย"
                onPointerDown={() => setVirtualAxis('turnYaw', -1)}
                onPointerUp={() => setVirtualAxis('turnYaw', 0)}
                onPointerLeave={() => setVirtualAxis('turnYaw', 0)}
                onPointerCancel={() => setVirtualAxis('turnYaw', 0)}
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-xs font-medium transition-colors sm:h-9 sm:w-9 sm:rounded-lg ${
                  isNight
                    ? 'bg-slate-800 text-slate-200 active:bg-amber-500'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-amber-500 active:text-white'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="เดินไปข้างหน้า"
                onPointerDown={() => setVirtualAxis('forward', 1)}
                onPointerUp={() => setVirtualAxis('forward', 0)}
                onPointerLeave={() => setVirtualAxis('forward', 0)}
                onPointerCancel={() => setVirtualAxis('forward', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-500 active:bg-emerald-700 sm:h-9 sm:w-9 sm:rounded-lg"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="หมุนมุมมอง 360 องศาไปทางขวา"
                onPointerDown={() => setVirtualAxis('turnYaw', 1)}
                onPointerUp={() => setVirtualAxis('turnYaw', 0)}
                onPointerLeave={() => setVirtualAxis('turnYaw', 0)}
                onPointerCancel={() => setVirtualAxis('turnYaw', 0)}
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-xs font-medium transition-colors sm:h-9 sm:w-9 sm:rounded-lg ${
                  isNight
                    ? 'bg-slate-800 text-slate-200 active:bg-amber-500'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-amber-500 active:text-white'
                }`}
              >
                <RotateCw className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label="เดินไปทางซ้าย"
                onPointerDown={() => setVirtualAxis('right', -1)}
                onPointerUp={() => setVirtualAxis('right', 0)}
                onPointerLeave={() => setVirtualAxis('right', 0)}
                onPointerCancel={() => setVirtualAxis('right', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-500 active:bg-emerald-700 sm:h-9 sm:w-9 sm:rounded-lg"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="เดินถอยหลัง"
                onPointerDown={() => setVirtualAxis('forward', -1)}
                onPointerUp={() => setVirtualAxis('forward', 0)}
                onPointerLeave={() => setVirtualAxis('forward', 0)}
                onPointerCancel={() => setVirtualAxis('forward', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-500 active:bg-emerald-700 sm:h-9 sm:w-9 sm:rounded-lg"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="เดินไปทางขวา"
                onPointerDown={() => setVirtualAxis('right', 1)}
                onPointerUp={() => setVirtualAxis('right', 0)}
                onPointerLeave={() => setVirtualAxis('right', 0)}
                onPointerCancel={() => setVirtualAxis('right', 0)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm transition-colors hover:bg-emerald-500 active:bg-emerald-700 sm:h-9 sm:w-9 sm:rounded-lg"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>
          </div>
        ) : (
          <div className="hidden w-44 lg:block" />
        )}
      </div>
    </div>
  );
}
