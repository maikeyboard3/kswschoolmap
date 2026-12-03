export type ZoneId = 'front' | 'center' | 'west' | 'east';

export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  zone: ZoneId;
  zoneLabel: string;
  description: string;
  /** World center X, Y, Z */
  position: [number, number, number];
  /** Floating label vertical height above ground */
  labelY: number;
  /** 2D footprint size [widthX, depthZ] for overlap checks */
  footprint: [number, number];
  /** Camera position offset relative to location target when zooming in */
  cameraOffset: [number, number, number];
  /** Optional accent color hex for UI indicator */
  accentColor: string;
}

export interface TimeOfDayState {
  hour: number;
  /** 0 = bright day, 1 = deep night */
  nightFactor: number;
  /** 0..1 sunset/sunrise warmth */
  twilightFactor: number;
  skyColor: string;
  fogColor: string;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  windowEmissiveIntensity: number;
  lampGlowIntensity: number;
  starOpacity: number;
  label: string;
}

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

export const OVERVIEW_CAMERA = {
  target: [-8, 1, 10] as [number, number, number],
  position: [-10, 74, 114] as [number, number, number],
};

export const ZONE_META: Record<ZoneId, { label: string; order: number }> = {
  front: { label: 'ด้านหน้า (ทิศใต้)', order: 1 },
  center: { label: 'โซนกลาง', order: 2 },
  west: { label: 'โซนซ้าย (ตะวันตก)', order: 3 },
  east: { label: 'โซนขวา (ตะวันออก)', order: 4 },
};

export const CAMPUS_LOCATIONS: CampusLocation[] = [
  // ── ด้านหน้า (ทิศใต้) ───────────────────────────────────────────
  {
    id: 'entrance-gate',
    name: 'ประตูทางเข้าโรงเรียน',
    shortName: 'ประตูทางเข้า',
    zone: 'front',
    zoneLabel: 'ด้านหน้า (ทิศใต้)',
    description:
      'ทางเข้าหลักฝั่งทิศใต้ติดถนนคอนกรีต มีซุ้มกำแพงสีส้ม-ครีม ประตูรั้วสีขาว แนวพุ่มไม้เขียวตัดแต่งขนาบสองข้างถนนสายกลางยาวไปจนถึงอาคารเรียนหลังที่ 2 (เว้นช่องตรงทางแยกถนน) และแนวรั้วตะแกรงเหล็กตาข่ายตลอดแนวด้านหน้าโรงเรียน',
    position: [0, 0, 54],
    labelY: 6.5,
    footprint: [8, 3],
    cameraOffset: [0, 14, 24],
    accentColor: '#EA580C',
  },
  {
    id: 'school-sign',
    name: 'ป้ายชื่อโรงเรียนโคกสะอาดวิทยาคม',
    shortName: 'ป้ายชื่อโรงเรียน',
    zone: 'front',
    zoneLabel: 'ด้านหน้า (ทิศใต้)',
    description:
      'ป้ายชื่อโรงเรียนโคกสะอาดวิทยาคม อำเภอโนนคูณ จังหวัดศรีสะเกษ ย้ายมาตั้งบริเวณด้านหน้าตรงกลางระหว่างโรงจอดรถมอเตอร์ไซค์นักเรียนและสนามวอลเลย์บอลชายหาด พร้อมป้ายปรัชญาและคำขวัญ',
    position: [-25.0, 0, 54.8],
    labelY: 5.5,
    footprint: [8, 2.2],
    cameraOffset: [0, 9, 18],
    accentColor: '#D97706',
  },

  // ── โซนกลาง ────────────────────────────────────────────────────
  {
    id: 'basketball-court',
    name: 'สนามบาสเกตบอล',
    shortName: 'สนามบาสเกตบอล',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'สนามบาสเกตบอลอยู่ซ้ายมือทันทีเมื่อเข้ามาทางประตูทางเข้า มีแป้นบาสเกตบอล 2 ฝั่ง ล้อมรอบด้วยต้นไม้ร่มรื่น',
    position: [-7.0, 0, 44],
    labelY: 5.2,
    footprint: [8.5, 11.5],
    cameraOffset: [12, 16, 18],
    accentColor: '#EA580C',
  },
  {
    id: 'beach-volleyball-court',
    name: 'สนามวอลเลย์บอลชายหาด',
    shortName: 'สนามวอลเลย์บอลชายหาด',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'สนามวอลเลย์บอลชายหาดพื้นทรายสีทองพร้อมตาข่ายกลางสนาม อยู่ติดกับสนามบาสเกตบอลทางทิศตะวันตก มีต้นไม้และที่นั่งม้านั่งหินอ่อนปูกระเบื้องสีขาวริมสนาม',
    position: [-16.2, 0, 44],
    labelY: 4.5,
    footprint: [8.5, 11.5],
    cameraOffset: [12, 16, 18],
    accentColor: '#D97706',
  },
  {
    id: 'futsal-court',
    name: 'สนามฟุตซอลคอนกรีต',
    shortName: 'สนามฟุตซอล',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'สนามฟุตซอลคอนกรีตขยับขึ้นไปด้านทิศเหนือ คั่นด้วยถนนตัดขวางจากฝั่งสนามวอลเลย์บอลชายหาด ติดกับลานเสาธงชาติและมีแนวม้านั่งปูกระเบื้องสีขาวตลอดแนวขอบสนาม',
    position: [-15.5, 0, 27],
    labelY: 4.5,
    footprint: [14, 9.5],
    cameraOffset: [12, 18, 20],
    accentColor: '#0284C7',
  },
  {
    id: 'salas-futsal',
    name: 'ศาลานั่งเล่น (2 หลัง)',
    shortName: 'ศาลานั่งเล่น',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'ศาลานั่งเล่นพักผ่อนทรงจั่วหลังคาเมทัลชีทสีฟ้า เสาปูนกลม 4 ต้น หันช่องเปิดเข้า-ออกทิศเหนือ-ใต้ พร้อมขอบปูนที่นั่งทั้งฝั่งตะวันตกและตะวันออก ตั้งอยู่ที่ 2 มุมของสนามฟุตซอลฝั่งทิศตะวันตก',
    position: [-24.8, 0, 26.5],
    labelY: 5.2,
    footprint: [2.8, 10],
    cameraOffset: [10, 12, 14],
    accentColor: '#0284C7',
  },
  {
    id: 'flagpole',
    name: 'เสาธงชาติและลานหน้าเสาธง',
    shortName: 'เสาธงชาติ',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'เสาธงชาติตั้งอยู่บนฐานเวทีคอนกรีตยกพื้นมีขั้นบันไดด้านหน้า ล้อมด้วยแนวเสารั้วโซ่สีขาว เสาธงประดับซ้าย-ขวา และแนวต้นไม้พุ่มเรียงเว้นระยะด้านหลังฐานเสาธงตลอดแนวศาลพระภูมิถึงศาลานั่งเล่น',
    position: [-15.5, 0, 19],
    labelY: 14.5,
    footprint: [9.2, 4.2],
    cameraOffset: [12, 12, 16],
    accentColor: '#DC2626',
  },
  {
    id: 'buddha-pavilion',
    name: 'ศาลาฐานพระพุทธรูป',
    shortName: 'ศาลาพระพุทธรูป',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'ศาลาประดิษฐานพระพุทธรูปปางมารวิชัยสีทองบนฐานบัว หลังคาจั่วเมทัลชีทสีฟ้าอ่อนหน้าจั่วสีน้ำเงินเข้ม รั้วลูกกรงปูนสีฟ้าอมเขียวตัดขอบน้ำตาล และผนังจิตรกรรมต้นโพธิ์ด้านหลัง มีทางเดินเชื่อมสู่ถนนหลัก ด้านหลังมีต้นโพธิ์ใหญ่ ต้นมะขาม และโต๊ะม้าหินอ่อน 2 ชุด',
    position: [-4.4, 0, 27.2],
    labelY: 6.2,
    footprint: [3.6, 3.6],
    cameraOffset: [10, 9, 12],
    accentColor: '#0284C7',
  },
  {
    id: 'spirit-house',
    name: 'ศาลพระภูมิ',
    shortName: 'ศาลพระภูมิ',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'ศาลพระภูมิและศาลตายายสีขาว-ทองประจำโรงเรียนตั้งอยู่คู่กันบนแท่นคอนกรีตยกระดับข้างศาลาฐานพระพุทธรูป มีทางเดินเชื่อมถนนสายกลางและพุ่มไม้ด้านหลัง',
    position: [-4.6, 0, 21.5],
    labelY: 5.5,
    footprint: [2.4, 3.2],
    cameraOffset: [9, 8, 11],
    accentColor: '#F59E0B',
  },
  {
    id: 'building-1',
    name: 'อาคารเรียนหลังที่ 1 (อาคารหลัก 2 ชั้น)',
    shortName: 'อาคารเรียน 1',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'อาคารเรียนหลัก 2 ชั้น ระเบียงอิฐบล็อกช่องลมสีขาวด้านหน้า ส่วนด้านหลังฝั่งอาคารเรียน 2 ไม่มีเสาค้ำ มีเพียงพื้นยื่นออกมาเล็กน้อย มุมตะวันออกเป็นห้องวิชาการ โถงทางเดินทะลุ ห้องโสตทัศนศึกษา ห้องบริหารงานทั่วไป บันไดวนซ้ายพร้อมห้องน้ำระหว่างชั้น และห้องพยาบาลฝั่งตะวันตก (ชั้น 2 ห้องริมตะวันตกปิดผนังด้านหน้าพร้อมประตูหันออกทางทิศตะวันออก)',
    position: [-17, 0, 7],
    labelY: 10.5,
    footprint: [25.6, 8.2],
    cameraOffset: [10, 19, 26],
    accentColor: '#2563EB',
  },
  {
    id: 'building-2',
    name: 'อาคารเรียนหลังที่ 2',
    shortName: 'อาคารเรียน 2',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'อาคารเรียน 2 ชั้น ระเบียงไม้สีน้ำตาล บันไดหันทิศตะวันออก-ตะวันตก โดยฝั่งตะวันออกวนซ้ายขึ้นบน และฝั่งตะวันตกวนขวาขึ้นบน พร้อมห้องน้ำระหว่างชั้นทั้งสองฝั่ง และโถงทางเดินทะลุเชื่อมต่อถนนทั้งด้านหน้าและด้านหลัง',
    position: [-17, 0, -7],
    labelY: 10.5,
    footprint: [25.6, 7],
    cameraOffset: [-22, 14, 14],
    accentColor: '#3B82F6',
  },
  {
    id: 'teacher-garage',
    name: 'โรงจอดรถครู',
    shortName: 'โรงจอดรถครู',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'โรงจอดรถหลังคาสีแดงอิฐ หันหน้าออกทางทิศตะวันตกเข้าสู่ถนนสายหลักและฝั่งตรงข้ามอาคารเรียนหลังแรก',
    position: [6.5, 0, 7],
    labelY: 5.2,
    footprint: [5.8, 6.8],
    cameraOffset: [-12, 10, 12],
    accentColor: '#B91C1C',
  },

  // ── โซนซ้าย (ตะวันตก) ──────────────────────────────────────────
  {
    id: 'canteen',
    name: 'โรงอาหาร',
    shortName: 'โรงอาหาร',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'โรงอาหารหลังคาลอนคู่สีเทามีช่องลมหน้าจั่ว ช่องระบายอากาศด้านบน หน้าต่างบานเลื่อนกระจก ถังเก็บน้ำฝนฝั่งตะวันตก พร้อมบันไดทางขึ้นทั้งด้านหน้าฝั่งถนนและด้านข้างซ้าย-ขวา',
    position: [-37, 0, 21],
    labelY: 8.2,
    footprint: [7.5, 17],
    cameraOffset: [18, 15, 18],
    accentColor: '#64748B',
  },
  {
    id: 'restroom-canteen',
    name: 'ห้องน้ำ',
    shortName: 'ห้องน้ำ',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'อาคารห้องน้ำนักเรียนตั้งอยู่ทางทิศเหนือของโรงอาหาร สะดวกต่อการใช้งานในโซนกลางและโรงอาหาร',
    position: [-37, 0, 7.5],
    labelY: 5.2,
    footprint: [5.5, 4],
    cameraOffset: [12, 11, 13],
    accentColor: '#0D9488',
  },
  {
    id: 'multipurpose-1',
    name: 'อาคารทับทิม',
    shortName: 'อาคารทับทิม',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'อาคารทับทิม อาคารอเนกประสงค์ชั้นเดียวทรงจั่วหลังคาเมทัลชีทยื่นกันสาด ผนังโทนขาวตัดฐานสีฟ้าอ่อน ประตูม้วนเหล็กตรงกลางพร้อมป้ายชื่ออาคารสีแดง และหน้าต่างบานเกล็ดไม้สลับกระจกใส',
    position: [-34.0, 0, 41],
    labelY: 8.2,
    footprint: [13, 7.5],
    cameraOffset: [12, 16, 20],
    accentColor: '#DC2626',
  },
  {
    id: 'motorcycle-parking',
    name: 'โรงจอดรถมอเตอร์ไซค์นักเรียน',
    shortName: 'โรงจอดรถมอเตอร์ไซค์',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'โรงจอดรถจักรยานยนต์นักเรียนยาวตามแนวด้านหลังทิศใต้ติดกับอาคารทับทิม ล้อมด้วยกรงตะแกรงเหล็ก มีประตูเข้าและถนนเชื่อมเข้ามาถึงทางฝั่งทิศตะวันออก',
    position: [-34.0, 0, 47.2],
    labelY: 4.5,
    footprint: [13, 3.8],
    cameraOffset: [12, 11, 14],
    accentColor: '#475569',
  },
  {
    id: 'multipurpose-2',
    name: 'อาคารอเนกประสงค์ 2',
    shortName: 'อาคารอเนกประสงค์ 2',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'อาคารอเนกประสงค์หลังที่ 2 ตั้งอยู่บริเวณมุมทิศตะวันตกเฉียงใต้ติดแนวกำแพงรั้วฝั่งทิศตะวันตก เชื่อมต่อถนนกับห้องน้ำและอาคารอเนกประสงค์ 1',
    position: [-51.5, 0, 38],
    labelY: 8.6,
    footprint: [7, 13],
    cameraOffset: [16, 15, 18],
    accentColor: '#4F46E5',
  },
  {
    id: 'restroom-front',
    name: 'ห้องน้ำ',
    shortName: 'ห้องน้ำ',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'อาคารห้องน้ำตั้งอยู่ระหว่างอาคารอเนกประสงค์ 1 และอาคารอเนกประสงค์ 2 หันหน้ามาทางทิศเหนือ มีถนนเชื่อมต่อระหว่างอาคารอเนกประสงค์ 1 ห้องน้ำ และอาคารอเนกประสงค์ 2',
    position: [-44.2, 0, 48.2],
    labelY: 5.0,
    footprint: [5, 4],
    cameraOffset: [10, 11, -14],
    accentColor: '#14B8A6',
  },
  {
    id: 'restroom-b2',
    name: 'ห้องน้ำ',
    shortName: 'ห้องน้ำ',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'อาคารห้องน้ำนักเรียนตั้งอยู่ด้านข้างอาคารเรียนหลังที่ 2 ทางทิศตะวันตก หันหน้าออกทางทิศตะวันออกเช่นเดียวกับห้องน้ำข้างอาคารเรียน 1',
    position: [-37, 0, -7],
    labelY: 5.2,
    footprint: [5.5, 4],
    cameraOffset: [12, 11, 13],
    accentColor: '#0D9488',
  },
  {
    id: 'giant-rain-tree',
    name: 'ต้นก้ามปูยักษ์',
    shortName: 'ต้นก้ามปูยักษ์',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'ต้นก้ามปูขนาดใหญ่แผ่กิ่งก้านให้ร่มเงากว้างขวาง อยู่ด้านหลังอาคารเรียนหลังที่ 2 ตรงข้ามกับหอประชุมหลังที่ 2',
    position: [-8.5, 0, -20],
    labelY: 11.5,
    footprint: [8, 8],
    cameraOffset: [14, 15, 18],
    accentColor: '#16A34A',
  },
  {
    id: 'teacher-houses-west',
    name: 'บ้านพักครู 3 หลัง (โซนตะวันตก)',
    shortName: 'บ้านพักครู (3 หลัง)',
    zone: 'west',
    zoneLabel: 'โซนซ้าย (ตะวันตก)',
    description:
      'กลุ่มบ้านพักครู 3 หลังขยับเข้ามาใกล้ต้นก้ามปูยักษ์ เรียงแนวเดียวกันทอดยาวไปทางทิศเหนือก่อนถึงสระน้ำ โดยหลังที่ 1 และ 2 เป็นบ้าน 2 ชั้น และหลังที่ 3 เป็นเรือนแถวห้องติดต่อกัน 5 ห้อง',
    position: [-15.8, 0, -35.5],
    labelY: 7.5,
    footprint: [11.5, 22.5],
    cameraOffset: [20, 19, 22],
    accentColor: '#EA580C',
  },

  // ── โซนขวา (ตะวันออก) ─────────────────────────────────────────
  {
    id: 'auditorium-1',
    name: 'หอประชุมหลังที่ 1',
    shortName: 'หอประชุม 1',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'หอประชุมขนาดใหญ่หลังแรก พื้นปูนขัดมันภายในมีเวทียกพื้นด้านทิศตะวันออก เก้าอี้นั่งชมพร้อมทางเดินกลางกว้าง สามารถเดินเข้าไปสำรวจภายในได้ และมีห้องน้ำติดด้านทิศใต้ที่ประตูหันออกทางทิศตะวันตกพร้อมพื้นปูนยื่นรับทางเดิน',
    position: [25, 0, 42],
    labelY: 9.5,
    footprint: [20, 16],
    cameraOffset: [12, 19, 25],
    accentColor: '#059669',
  },
  {
    id: 'football-field',
    name: 'สนามฟุตบอล (สนามหญ้า)',
    shortName: 'สนามฟุตบอล',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'สนามฟุตบอลหญ้าสีเขียวขนาดใหญ่ กว้างและทอดยาวตั้งแต่หอประชุมหลังที่ 1 ไปจนถึงหอประชุมหลังที่ 2',
    position: [25, 0, 11],
    labelY: 5.5,
    footprint: [25, 44],
    cameraOffset: [28, 32, 32],
    accentColor: '#15803D',
  },
  {
    id: 'petanque-court',
    name: 'สนามเปตอง',
    shortName: 'สนามเปตอง',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'สนามเปตองพื้นกรวดสำหรับฝึกซ้อมและแข่งขัน ย้ายมาตั้งอยู่ตรงแนวเดียวกับอาคารเรียนหลังที่ 2 พร้อมที่นั่งพักริมสนามและถนนเชื่อมต่อจากถนนสายกลาง',
    position: [7.5, 0, -7.0],
    labelY: 4.5,
    footprint: [7.0, 6.2],
    cameraOffset: [12, 13, 14],
    accentColor: '#CA8A04',
  },
  {
    id: 'water-tower',
    name: 'แท้งน้ำประปา',
    shortName: 'แท้งน้ำประปา',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'หอถังสูงและถังเก็บน้ำประปาประจำโรงเรียน ตั้งอยู่ตรงมุมทางแยกก่อนเลี้ยวขวาเข้าสู่อาคารเรียนหลังที่ 4 พร้อมถังสำรองน้ำและโรงสูบน้ำ',
    position: [6.5, 0, -25.0],
    labelY: 9.2,
    footprint: [5.5, 5.5],
    cameraOffset: [11, 13, 15],
    accentColor: '#0284C7',
  },
  {
    id: 'auditorium-2',
    name: 'หอประชุมหลังที่ 2',
    shortName: 'หอประชุม 2',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'หอประชุมขนาดใหญ่หลังที่สอง ตั้งอยู่เยื้องจากสนามเปตองไปทางทิศตะวันออก เชื่อมต่อปลายด้านเหนือของสนามฟุตบอล',
    position: [25, 0, -20],
    labelY: 9.5,
    footprint: [21, 11],
    cameraOffset: [14, 19, 25],
    accentColor: '#047857',
  },
  {
    id: 'restroom-b4',
    name: 'ห้องน้ำ',
    shortName: 'ห้องน้ำ',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'อาคารห้องน้ำนักเรียนฝั่งทิศตะวันตกของอาคารเรียนหลังที่ 4 ขยับถอยไปด้านหลังเยื้องสระน้ำ พร้อมทางเดินคอนกรีตเชื่อมต่อถึงถนนหลัก',
    position: [7.5, 0, -42.5],
    labelY: 5.2,
    footprint: [5.5, 4],
    cameraOffset: [10, 11, 14],
    accentColor: '#0D9488',
  },
  {
    id: 'building-4',
    name: 'อาคารเรียนหลังที่ 4 (4 ชั้น โถงล่างกว้าง)',
    shortName: 'อาคารเรียน 4 (4 ชั้น)',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'อาคารเรียนสูง 4 ชั้น ตั้งอยู่ข้างหอประชุมหลังที่ 2 ทางด้านทิศเหนือ ชั้นแรกเป็นโถงโล่งกว้าง ด้านหน้าติดถนนคอนกรีตเชื่อมต่อหอประชุมหลังที่ 2 และด้านหลังมีสระน้ำขนาดใหญ่',
    position: [24, 0, -37],
    labelY: 16.5,
    footprint: [21, 7.5],
    cameraOffset: [14, 24, 28],
    accentColor: '#1D4ED8',
  },
  {
    id: 'school-pond',
    name: 'สระน้ำขนาดใหญ่ (หลังอาคารเรียน 4)',
    shortName: 'สระน้ำขนาดใหญ่',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'สระน้ำขนาดใหญ่ตั้งอยู่ด้านหลังอาคารเรียนหลังที่ 4 ทางด้านทิศเหนือ ล้อมรอบด้วยแนวต้นไม้ร่มรื่น',
    position: [22, 0, -53],
    labelY: 4.5,
    footprint: [32, 16],
    cameraOffset: [20, 22, 26],
    accentColor: '#0284C7',
  },
  {
    id: 'teacher-house-east',
    name: 'บ้านพักครู (โซนตะวันออก)',
    shortName: 'บ้านพักครู (ตะวันออก)',
    zone: 'east',
    zoneLabel: 'โซนขวา (ตะวันออก)',
    description:
      'บ้านพักครูโซนตะวันออกตั้งอยู่แนวเดียวตรงกับหอประชุมหลังที่ 2 มีถนนคอนกรีตเชื่อมต่อถึงหน้าบ้าน ท่ามกลางบรรยากาศร่มรื่นริมรั้วโรงเรียน',
    position: [43, 0, -20],
    labelY: 6.0,
    footprint: [6.5, 5.5],
    cameraOffset: [14, 12, 16],
    accentColor: '#D97706',
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerpColorHex(hexA: string, hexB: string, t: number): string {
  const c = clamp01(t);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const rr = Math.round(lerp(ar, br, c));
  const rg = Math.round(lerp(ag, bg, c));
  const rb = Math.round(lerp(ab, bb, c));
  return `#${((1 << 24) | (rr << 16) | (rg << 8) | rb).toString(16).slice(1)}`;
}

/**
 * Computes lighting, sky, fog, window glow, and street lamp brightness
 * from an hour in [6, 22].
 */
export function computeTimeOfDayState(rawHour: number): TimeOfDayState {
  const hour = Math.max(6, Math.min(22, rawHour));

  let nightFactor = 0;
  if (hour < 7.5) {
    nightFactor = clamp01((7.5 - hour) / 1.5) * 0.65;
  } else if (hour > 17.25) {
    nightFactor = clamp01((hour - 17.25) / 1.85);
  }

  const dawnPeak = Math.exp(-Math.pow((hour - 6.6) / 0.85, 2));
  const duskPeak = Math.exp(-Math.pow((hour - 17.75) / 0.85, 2));
  const twilightFactor = clamp01(Math.max(dawnPeak, duskPeak));

  const daySky = '#7EC8F5';
  const twilightSky = '#F59E6C';
  const nightSky = '#091226';

  let skyColor = daySky;
  if (hour < 12) {
    skyColor = lerpColorHex(twilightSky, daySky, clamp01((hour - 6.2) / 2.2));
    if (hour < 6.5) {
      skyColor = lerpColorHex('#162240', twilightSky, clamp01((hour - 6) / 0.5));
    }
  } else {
    const toTwilight = clamp01((hour - 16.2) / 1.5);
    const toNight = clamp01((hour - 17.5) / 1.4);
    skyColor = lerpColorHex(daySky, twilightSky, toTwilight);
    skyColor = lerpColorHex(skyColor, nightSky, toNight);
  }

  const fogColor = lerpColorHex(
    skyColor,
    '#D8EEFC',
    (1 - nightFactor) * (1 - twilightFactor) * 0.35
  );

  const sunProgress = clamp01((hour - 6) / 12);
  const sunAngle = sunProgress * Math.PI;
  const sunX = Math.cos(sunAngle) * -85;
  const sunY = nightFactor > 0.7 ? 65 : Math.max(18, Math.sin(sunAngle) * 95);
  const sunZ = 48;

  const sunColor =
    nightFactor > 0.7
      ? '#7EA8E6'
      : lerpColorHex('#FFF5DF', '#FF9F5A', twilightFactor);

  const sunIntensity =
    nightFactor > 0.7
      ? 0.28
      : lerp(1.75, 0.35, nightFactor) + twilightFactor * 0.2;

  const hemiSkyColor = lerpColorHex('#BAE6FD', '#172554', nightFactor);
  const hemiGroundColor = lerpColorHex('#D9C398', '#090D1A', nightFactor);
  const hemiIntensity = lerp(0.95, 0.22, nightFactor);

  const lampCurve = clamp01((nightFactor - 0.18) / 0.5);
  const windowEmissiveIntensity = lampCurve * 2.1;
  const lampGlowIntensity = lampCurve * 2.4;
  const starOpacity = clamp01((nightFactor - 0.4) / 0.45);

  let label = 'กลางวัน';
  if (hour < 8) label = 'ยามเช้า';
  else if (hour < 16.5) label = 'กลางวัน';
  else if (hour < 18.7) label = 'ยามเย็น';
  else label = 'กลางคืน';

  return {
    hour,
    nightFactor,
    twilightFactor,
    skyColor,
    fogColor,
    sunColor,
    sunIntensity,
    sunPosition: [sunX, sunY, sunZ],
    hemiSkyColor,
    hemiGroundColor,
    hemiIntensity,
    windowEmissiveIntensity,
    lampGlowIntensity,
    starOpacity,
    label,
  };
}

export function formatThaiTime(hour: number): string {
  const wholeHours = Math.floor(hour);
  const mins = Math.round((hour - wholeHours) * 60);
  const hStr = String(wholeHours).padStart(2, '0');
  const mStr = String(mins === 60 ? 0 : mins).padStart(2, '0');
  return `${hStr}:${mStr} น.`;
}

export function findOverlappingFootprints(
  locations: CampusLocation[]
): Array<[string, string]> {
  const overlaps: Array<[string, string]> = [];
  for (let i = 0; i < locations.length; i++) {
    for (let j = i + 1; j < locations.length; j++) {
      const a = locations[i];
      const b = locations[j];
      const dx = Math.abs(a.position[0] - b.position[0]);
      const dz = Math.abs(a.position[2] - b.position[2]);
      const minDx = (a.footprint[0] + b.footprint[0]) / 2;
      const minDz = (a.footprint[1] + b.footprint[1]) / 2;
      if (dx < minDx - 0.05 && dz < minDz - 0.05) {
        overlaps.push([a.id, b.id]);
      }
    }
  }
  return overlaps;
}

export function ndcToScreen(
  ndcX: number,
  ndcY: number,
  ndcZ: number,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number; visible: boolean } {
  const inFront = ndcZ >= -1 && ndcZ <= 1;
  const x = ((ndcX + 1) * 0.5) * viewportWidth;
  const y = ((-ndcY + 1) * 0.5) * viewportHeight;
  const inBounds =
    x >= -60 && x <= viewportWidth + 60 && y >= -40 && y <= viewportHeight + 40;
  return {
    x,
    y,
    visible: inFront && inBounds,
  };
}

/**
 * Returns clockwise screen-space rotation (degrees) for the North needle/dial
 * given the camera's horizontal world look vector (dirX, dirZ).
 * World North = -Z, East = +X, South = +Z, West = -X.
 */
export function computeCompassNorthDeg(dirX: number, dirZ: number): number {
  const deg = (Math.atan2(-dirX, -dirZ) * 180) / Math.PI;
  return deg === 0 ? 0 : deg;
}
