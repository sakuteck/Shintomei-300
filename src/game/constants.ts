import {
  ActiveWeather,
  CarPaintId,
  GraphicsFeatureKey,
  GraphicsSettings,
  TrafficArchetype,
  TrafficDensity,
  VehicleType,
} from '../types/game';

export const EXPRESSWAY = {
  LANE_WIDTH: 3.75,
  LANE_COUNT: 3,
  // Left-hand traffic (左側通行):
  // Lane 0 (第1走行車線・左): -3.75
  // Lane 1 (第2走行車線・中央): 0.0
  // Lane 2 (追越車線・右): +3.75
  LANE_CENTERS: [-3.75, 0.0, 3.75] as const,
  LEFT_SHOULDER_WIDTH: 2.75,
  RIGHT_SHOULDER_WIDTH: 1.5,
  ROAD_LEFT_EDGE: -8.375,
  ROAD_RIGHT_EDGE: 7.125,
  ROAD_WIDTH: 15.5,
  MEDIAN_X: 7.85,
  MEDIAN_WIDTH: 1.45,
  ONCOMING_CENTER_X: 16.325,
  ONCOMING_LANE_CENTERS: [12.575, 16.325, 20.075] as const,
  SEGMENT_LENGTH: 5,
  VISIBLE_SEGMENTS_AHEAD: 136,
  VISIBLE_SEGMENTS_BEHIND: 8,
  TUNNEL_INTERVAL_M: 2800,
  TUNNEL_LENGTH_M: 480,
  GANTRY_INTERVAL_M: 450,
  LAMP_INTERVAL_M: 40,
};

export const JCT_BRANCH_LENGTH_M = 5000;
export const IC_LOCAL_LENGTH_M = 1000;
export const IC_LOCAL_SIG_DISTANCES = [330, 670, IC_LOCAL_LENGTH_M] as const;

export const PARKING_BAY_COORDS = {
  sa: { laneOffset: -40.5, ds: 0, halfW: 3.8, halfL: 7.2 },
  pa: { laneOffset: -28.2, ds: 0, halfW: 3.4, halfL: 7.2 },
} as const;

export type FacilityStyleId =
  | 'jct-3way'
  | 'jct-4way'
  | 'ic-exit'
  | 'suruga-sa'
  | 'shimizu-pa'
  | 'shizuoka-sa'
  | 'kakegawa-pa'
  | 'hamamatsu-sa';

export interface RouteMilestone {
  id: string;
  sPos: number;
  type: 'jct' | 'sa' | 'pa' | 'ic';
  styleId: FacilityStyleId;
  nameJa: string;
  routeCode: string;
  branchNameJa: string;
  mainAheadJa: string;
  featureJa: string;
  restBonusTitleJa?: string;
  restBonusBodyJa?: string;
  realKmPost: number;
}

export const ROUTE_START_KM_POST = 0.0;

// Authentic 1:1 real-world E1A Shin-Tomei Downbound 33-facility layout (KP 0.0 Ebina-Minami JCT -> KP 253.2 Toyota-Higashi JCT)
// Kanagawa (KP 0.0–46.2) -> Shizuoka (KP 46.2–198.0, 120km/h zone from KP 53.3 Gotenba JCT to KP 198.0 Hamamatsu-Inasa JCT) -> Aichi (KP 198.0–253.2)
export const SHIN_TOMEI_ROUTE: RouteMilestone[] = [
  // 1. 神奈川県区間
  {
    id: 'ebina-minami-jct',
    sPos: 0,
    type: 'jct',
    styleId: 'jct-4way',
    nameJa: '海老名南JCT',
    routeCode: 'C4',
    branchNameJa: '圏央道 相模原 / 茅ヶ崎',
    mainAheadJa: '厚木南・伊勢原JCT・静岡',
    featureJa: 'E1A新東名 始点（圏央道4方向接続）＋ 5.0km連絡路',
    realKmPost: 0.0,
  },
  {
    id: 'atsugi-minami-ic',
    sPos: 1500,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '厚木南IC',
    routeCode: 'IC',
    branchNameJa: '厚木・平塚（国道129号）',
    mainAheadJa: '伊勢原JCT・新秦野・静岡',
    featureJa: '厚木・平塚方面 4レーン料金所',
    realKmPost: 1.5,
  },
  {
    id: 'isehara-jct',
    sPos: 5800,
    type: 'jct',
    styleId: 'jct-3way',
    nameJa: '伊勢原JCT',
    routeCode: 'E1',
    branchNameJa: '東名 厚木・東京',
    mainAheadJa: '伊勢原大山・新秦野・御殿場',
    featureJa: '東名高速接続高架 ＋ 5.0km連絡路',
    realKmPost: 5.8,
  },
  {
    id: 'isehara-oyama-ic',
    sPos: 8200,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '伊勢原大山IC',
    routeCode: 'IC',
    branchNameJa: '伊勢原・大山（県道603号）',
    mainAheadJa: '秦野丹沢・新秦野・御殿場',
    featureJa: '丹沢大山アクセス 4レーン料金所',
    realKmPost: 8.2,
  },
  {
    id: 'hadano-tanzawa-sa',
    sPos: 17900,
    type: 'sa',
    styleId: 'shizuoka-sa',
    nameJa: '秦野丹沢SA／SIC',
    routeCode: 'SA',
    branchNameJa: '秦野丹沢SA・スマートIC',
    mainAheadJa: '新秦野・山北・新御殿場',
    featureJa: 'スマートIC開通済・SA事業中エリア（先行体験広場）',
    restBonusTitleJa: '【秦野丹沢SA／SIC】丹沢山麓テラス 先行入庫 +500pts！',
    restBonusBodyJa: '現実ではスマートIC先行開通＆SA事業中エリア！構内は前後左右＆バックで自由に移動・駐車(+800pts)できます。',
    realKmPost: 17.9,
  },
  {
    id: 'shinhadano-ic',
    sPos: 21000,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新秦野IC',
    routeCode: 'IC',
    branchNameJa: '秦野・国道246号',
    mainAheadJa: '山北（事業中区間）・新御殿場',
    featureJa: '東側開通区間西端（この先・事業中未開通区間を連続走行）',
    realKmPost: 21.0,
  },
  {
    id: 'yamakita-sic',
    sPos: 33600,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '山北スマートIC（仮称）',
    routeCode: 'SIC',
    branchNameJa: '山北・丹沢湖（事業中区間）',
    mainAheadJa: '小山PA・新御殿場・御殿場JCT',
    featureJa: '事業中（未開通区間）スマートIC先行レイアウト',
    realKmPost: 33.6,
  },

  // 2. 静岡県区間
  {
    id: 'oyama-pa',
    sPos: 42100,
    type: 'pa',
    styleId: 'kakegawa-pa',
    nameJa: '小山PA／SIC（仮称）',
    routeCode: 'PA',
    branchNameJa: '小山PA・スマートIC（事業中）',
    mainAheadJa: '新御殿場・御殿場JCT・駿河湾沼津',
    featureJa: '事業中（未開通区間）・富士東麓山間PA先行レイアウト',
    restBonusTitleJa: '【小山PA／SIC（仮称）】富士東麓PA 先行休憩 +350pts！',
    restBonusBodyJa: '事業中の未開通区間（新秦野〜新御殿場）のPA構内です！自由に転回・駐車して先の新御殿場IC方面へ進めます。',
    realKmPost: 42.1,
  },
  {
    id: 'shingotenba-ic',
    sPos: 46200,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新御殿場IC',
    routeCode: 'IC',
    branchNameJa: '御殿場・東富士五湖道路',
    mainAheadJa: '御殿場JCT（120km/h区間入口）',
    featureJa: '西側開通区間東端・東富士五湖道路接続料金所',
    realKmPost: 46.2,
  },
  {
    id: 'gotenba-jct',
    sPos: 53300,
    type: 'jct',
    styleId: 'jct-3way',
    nameJa: '御殿場JCT',
    routeCode: 'E1',
    branchNameJa: '東名 御殿場 / 東京・沼津',
    mainAheadJa: '長泉沼津・駿河湾沼津（ここから120km/h区間）',
    featureJa: '東名接続・現実120km/h指定区間起点 ＋ 5.0km連絡路',
    realKmPost: 53.3,
  },
  {
    id: 'nagaizumi-numazu-ic',
    sPos: 66500,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '長泉沼津IC',
    routeCode: 'IC',
    branchNameJa: '沼津・伊豆縦貫道（三島）',
    mainAheadJa: '駿河湾沼津SA・新富士・静岡',
    featureJa: '伊豆縦貫道接続 4レーン料金所',
    realKmPost: 66.5,
  },
  {
    id: 'neopasa-suruga',
    sPos: 72000,
    type: 'sa',
    styleId: 'suruga-sa',
    nameJa: '駿河湾沼津SA／SIC',
    routeCode: 'SA',
    branchNameJa: '駿河湾沼津SA・スマートIC',
    mainAheadJa: '新富士・新清水・静岡',
    featureJa: '地中海リゾート・駿河湾展望テラス＆鐘の広場',
    restBonusTitleJa: '【駿河湾沼津SA／SIC】駿河湾オーシャンテラス到着 +500pts！',
    restBonusBodyJa: '構内では車やバイクを自由に操縦・転回して緑枠 [P] へ駐車できます！前方の出口ゲート・加速車線から本線へ合流できます。',
    realKmPost: 72.0,
  },
  {
    id: 'shinfuji-ic',
    sPos: 86800,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新富士IC',
    routeCode: 'IC',
    branchNameJa: '富士・富士宮（西富士道路）',
    mainAheadJa: '新清水IC・清水PA・静岡',
    featureJa: '西富士道路接続 4レーン料金所',
    realKmPost: 86.8,
  },
  {
    id: 'shinshimizu-ic',
    sPos: 101200,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新清水IC',
    routeCode: 'IC',
    branchNameJa: '清水・国道52号',
    mainAheadJa: '清水PA・新清水JCT・静岡',
    featureJa: '清水山間アクセス 4レーン料金所',
    realKmPost: 101.2,
  },
  {
    id: 'neopasa-shimizu',
    sPos: 103200,
    type: 'pa',
    styleId: 'shimizu-pa',
    nameJa: '清水PA',
    routeCode: 'PA',
    branchNameJa: 'NEOPASA 清水PA 入口',
    mainAheadJa: '新清水JCT・新静岡・静岡SA',
    featureJa: '赤レンガ＆鉄骨ガレージ・バイク＆名車展示ピット',
    restBonusTitleJa: '【清水PA】くるま旅ガレージピット休憩 +350pts！',
    restBonusBodyJa: '赤レンガと鉄骨のモータースポーツ風PA！構内で自由に転回・駐車し、前方の出口ゲート・加速車線から本線復帰できます。',
    realKmPost: 103.2,
  },
  {
    id: 'shinshimizu-jct',
    sPos: 110600,
    type: 'jct',
    styleId: 'jct-4way',
    nameJa: '新清水JCT',
    routeCode: 'E52',
    branchNameJa: '清水連絡路・中部横断道 甲府',
    mainAheadJa: '新静岡・静岡SA・浜松',
    featureJa: '清水連絡路・中部横断道接続 5.0kmコース',
    realKmPost: 110.6,
  },
  {
    id: 'shinshizuoka-ic',
    sPos: 119800,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新静岡IC',
    routeCode: 'IC',
    branchNameJa: '静岡市街・葵区（県道27号）',
    mainAheadJa: '静岡SA・藤枝岡部・浜松',
    featureJa: '静岡北街道アクセス 4レーン料金所',
    realKmPost: 119.8,
  },
  {
    id: 'neopasa-shizuoka',
    sPos: 131000,
    type: 'sa',
    styleId: 'shizuoka-sa',
    nameJa: '静岡SA／SIC',
    routeCode: 'SA',
    branchNameJa: '静岡SA・スマートIC',
    mainAheadJa: '藤枝岡部・島田金谷・浜松',
    featureJa: '静岡杉ルーバー建築・茶畑テラス＆しずおかマルシェ',
    restBonusTitleJa: '【静岡SA／SIC】静岡杉＆お茶マルシェ休憩 +500pts！',
    restBonusBodyJa: '構内で通常のクルマ同様にハンドルで自由移動・駐車が可能！前方出口の長い加速車線から本線へ合流してください。',
    realKmPost: 131.0,
  },
  {
    id: 'fujieda-okabe-ic',
    sPos: 138400,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '藤枝岡部IC',
    routeCode: 'IC',
    branchNameJa: '藤枝・岡部（国道1号バイパス）',
    mainAheadJa: '藤枝PA・島田金谷・掛川',
    featureJa: '藤枝岡部バイパス接続 4レーン料金所',
    realKmPost: 138.4,
  },
  {
    id: 'fujieda-pa',
    sPos: 141300,
    type: 'pa',
    styleId: 'kakegawa-pa',
    nameJa: '藤枝PA',
    routeCode: 'PA',
    branchNameJa: '藤枝PA 入口',
    mainAheadJa: '島田金谷・掛川PA・浜松',
    featureJa: '志太平野・茶処スタンド＆24HリフレッシュPA',
    restBonusTitleJa: '【藤枝PA】茶処PAリフレッシュ休憩 +350pts！',
    restBonusBodyJa: '構内で自由にステアリング操作・バック・駐車を楽しめます。前方の出口ゲートから加速車線を通って本線へ！',
    realKmPost: 141.3,
  },
  {
    id: 'shimada-ic',
    sPos: 153400,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '島田金谷IC',
    routeCode: 'IC',
    branchNameJa: '島田・富士山静岡空港（国道473号）',
    mainAheadJa: '掛川PA・森掛川・浜松',
    featureJa: '茶畑の丘・富士山静岡空港アクセス料金所',
    realKmPost: 153.4,
  },
  {
    id: 'kakegawa-pa',
    sPos: 161000,
    type: 'pa',
    styleId: 'kakegawa-pa',
    nameJa: '掛川PA',
    routeCode: 'PA',
    branchNameJa: '掛川PA 入口',
    mainAheadJa: '森掛川・遠州森町・浜松',
    featureJa: '茶処・和風宿場モダン小型PA（24H休憩所）',
    restBonusTitleJa: '【掛川PA】茶処・宿場モダンPAでひと息 +350pts！',
    restBonusBodyJa: '構内で自由にステアリング操作・バック・駐車を楽しめます。前方の出口ゲートから加速車線を通って本線へ！',
    realKmPost: 161.0,
  },
  {
    id: 'mori-kakegawa-ic',
    sPos: 170300,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '森掛川IC',
    routeCode: 'IC',
    branchNameJa: '森町・掛川北部（県道40号）',
    mainAheadJa: '遠州森町PA・新磐田・浜松',
    featureJa: '小國神社・太田川沿い 4レーン料金所',
    realKmPost: 170.3,
  },
  {
    id: 'enshu-morimachi-pa',
    sPos: 173700,
    type: 'pa',
    styleId: 'shimizu-pa',
    nameJa: '遠州森町PA／SIC',
    routeCode: 'PA',
    branchNameJa: '遠州森町PA・スマートIC',
    mainAheadJa: '新磐田・浜松浜北・浜松SA',
    featureJa: '遠州の小京都・森町茶＆名物グルメPA',
    restBonusTitleJa: '【遠州森町PA／SIC】森町PA立ち寄り休憩 +350pts！',
    restBonusBodyJa: '構内で自由に転回・駐車できます！前方出口から加速車線を通って浜松SA・豊田東方面へ合流できます。',
    realKmPost: 173.7,
  },
  {
    id: 'shiniwata-sic',
    sPos: 178100,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新磐田スマートIC',
    routeCode: 'SIC',
    branchNameJa: '磐田・天竜川東岸',
    mainAheadJa: '浜松浜北・浜松SA・浜松いなさJCT',
    featureJa: 'ETC専用スマートインターチェンジ出口',
    realKmPost: 178.1,
  },
  {
    id: 'hamamatsu-hamakita-ic',
    sPos: 182400,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '浜松浜北IC',
    routeCode: 'IC',
    branchNameJa: '浜松市街・浜北（国道152号）',
    mainAheadJa: '浜松SA・浜松いなさJCT・豊田東',
    featureJa: '浜松浜北・天竜アクセス 4レーン料金所',
    realKmPost: 182.4,
  },
  {
    id: 'neopasa-hamamatsu',
    sPos: 188500,
    type: 'sa',
    styleId: 'hamamatsu-sa',
    nameJa: '浜松SA／SIC',
    routeCode: 'SA',
    branchNameJa: '浜松SA・スマートIC',
    mainAheadJa: '浜松いなさJCT・新城・豊田東',
    featureJa: '音楽のまち浜松・巨大ピアノ鍵盤ファサード＆音楽ドーム',
    restBonusTitleJa: '【浜松SA／SIC】ピアノ鍵盤テラス休憩 +500pts！',
    restBonusBodyJa: 'ピアノ鍵盤の建物の前で自由移動・駐車できます！前方の出口案内ゲートを通って加速車線から本線へ合流しましょう。',
    realKmPost: 188.5,
  },
  {
    id: 'hamamatsu-inasa-jct',
    sPos: 198000,
    type: 'jct',
    styleId: 'jct-4way',
    nameJa: '浜松いなさJCT',
    routeCode: 'E69',
    branchNameJa: '引佐連絡路・三遠南信道',
    mainAheadJa: '新城・岡崎SA・豊田東JCT（愛知県区間へ）',
    featureJa: '引佐連絡路接続・現実120km/h区間終端 ＋ 5.0km連絡路',
    realKmPost: 198.0,
  },

  // 3. 愛知県区間
  {
    id: 'shinshiro-ic',
    sPos: 210400,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '新城IC',
    routeCode: 'IC',
    branchNameJa: '新城・湯谷温泉（国道151号）',
    mainAheadJa: '長篠設楽原PA・岡崎東・豊田東JCT',
    featureJa: '奥三河・新城アクセス 4レーン料金所',
    realKmPost: 210.4,
  },
  {
    id: 'nagashino-pa',
    sPos: 212800,
    type: 'pa',
    styleId: 'kakegawa-pa',
    nameJa: '長篠設楽原PA',
    routeCode: 'PA',
    branchNameJa: '長篠設楽原PA 入口',
    mainAheadJa: '岡崎東・岡崎SA・豊田東JCT',
    featureJa: '長篠・設楽原の戦い 歴史陣屋モダンPA',
    restBonusTitleJa: '【長篠設楽原PA】歴史陣屋PA休憩 +350pts！',
    restBonusBodyJa: '戦国歴史ロマンのPA構内で自由に操縦・駐車できます。出口ゲートから加速車線を通って岡崎・豊田東方面へ！',
    realKmPost: 212.8,
  },
  {
    id: 'okazaki-higashi-ic',
    sPos: 236500,
    type: 'ic',
    styleId: 'ic-exit',
    nameJa: '岡崎東IC',
    routeCode: 'IC',
    branchNameJa: '岡崎・作手（国道473号）',
    mainAheadJa: '岡崎SA・豊田東JCT（終点）',
    featureJa: '三河山間アクセス 4レーン料金所',
    realKmPost: 236.5,
  },
  {
    id: 'okazaki-sa',
    sPos: 250300,
    type: 'sa',
    styleId: 'hamamatsu-sa',
    nameJa: '岡崎SA',
    routeCode: 'SA',
    branchNameJa: 'NEOPASA 岡崎SA 入口',
    mainAheadJa: '豊田東JCT（終点・伊勢湾岸道）',
    featureJa: '岡崎宿・八丁味噌＆名古屋めし大型サービスエリア',
    restBonusTitleJa: '【岡崎SA】NEOPASA 岡崎 到着 +500pts！',
    restBonusBodyJa: 'まもなく終点の豊田東JCT（KP 253.2）です！構内で自由移動・駐車したあと、ラスト3kmの本線ランへ合流しましょう。',
    realKmPost: 250.3,
  },
  {
    id: 'toyota-higashi-jct',
    sPos: 253200,
    type: 'jct',
    styleId: 'jct-4way',
    nameJa: '豊田東JCT',
    routeCode: 'C3',
    branchNameJa: '伊勢湾岸道・東海環状道',
    mainAheadJa: '新東名 終点ゲート（KP 253.2 全線走破）',
    featureJa: 'E1A新東名 終点（伊勢湾岸道・東海環状道接続）',
    realKmPost: 253.2,
  },
];

export const ROUTE_TOTAL_LENGTH_M = 253700;

export interface VehiclePhysicsSpec {
  id: VehicleType;
  nameJa: string;
  shortJa: string;
  taglineJa: string;
  MAX_SPEED_KMH: number;
  MAX_SPEED_MS: number;
  MASS_KG: number;
  WHEELBASE_M: number;
  DRAG_COEFF_AREA: number;
  AIR_DENSITY: number;
  ROLLING_RESISTANCE: number;
  DOWNFORCE_COEFF: number;
  MAX_ENGINE_FORCE_N: number;
  MAX_BRAKE_FORCE_N: number;
  GEAR_RATIOS: readonly number[];
  FINAL_DRIVE: number;
  WHEEL_RADIUS_M: number;
  IDLE_RPM: number;
  REDLINE_RPM: number;
  SHIFT_UP_RPM: number;
  SHIFT_DOWN_RPM: number;
  HALF_WIDTH_M: number;
  HALF_LENGTH_M: number;
  MAX_ROLL_RAD: number;
  STEER_AUTHORITY: number;
  CAM_DIST_OFFSET: number;
  CAM_HEIGHT_OFFSET: number;
  HAS_EXHAUST_FLAMES: boolean;
  HAS_WIPERS: boolean;
  IS_DIRECT_DRIVE: boolean;
}

export const VEHICLE_SPECS: Record<VehicleType, VehiclePhysicsSpec> = {
  car: {
    id: 'car',
    nameJa: 'GT スポーツカー',
    shortJa: 'GTカー',
    taglineJa: '6速MT · 高回転直6エンジン（自然な220km/h級加速） · 300km/h',
    MAX_SPEED_KMH: 300,
    MAX_SPEED_MS: 300 / 3.6,
    MASS_KG: 1420,
    WHEELBASE_M: 2.72,
    DRAG_COEFF_AREA: 0.44,
    AIR_DENSITY: 1.225,
    ROLLING_RESISTANCE: 0.013,
    DOWNFORCE_COEFF: 1.25,
    MAX_ENGINE_FORCE_N: 4100,
    MAX_BRAKE_FORCE_N: 21000,
    GEAR_RATIOS: [3.15, 2.15, 1.56, 1.2, 0.96, 0.78] as const,
    FINAL_DRIVE: 3.55,
    WHEEL_RADIUS_M: 0.34,
    IDLE_RPM: 1050,
    REDLINE_RPM: 8400,
    SHIFT_UP_RPM: 7950,
    SHIFT_DOWN_RPM: 4100,
    HALF_WIDTH_M: 0.94,
    HALF_LENGTH_M: 2.3,
    MAX_ROLL_RAD: 0.044,
    STEER_AUTHORITY: 0.86,
    CAM_DIST_OFFSET: 0,
    CAM_HEIGHT_OFFSET: 0,
    HAS_EXHAUST_FLAMES: true,
    HAS_WIPERS: true,
    IS_DIRECT_DRIVE: false,
  },
  bike: {
    id: 'bike',
    nameJa: 'スーパースポーツバイク',
    shortJa: 'バイク',
    taglineJa: '14,500rpm 並列4気筒 · 緻密ハンドリング · 車間すり抜け',
    MAX_SPEED_KMH: 300,
    MAX_SPEED_MS: 300 / 3.6,
    MASS_KG: 218,
    WHEELBASE_M: 1.46,
    DRAG_COEFF_AREA: 0.28,
    AIR_DENSITY: 1.225,
    ROLLING_RESISTANCE: 0.013,
    DOWNFORCE_COEFF: 0.24,
    MAX_ENGINE_FORCE_N: 1650,
    MAX_BRAKE_FORCE_N: 4800,
    GEAR_RATIOS: [2.65, 2.05, 1.66, 1.38, 1.18, 1.04] as const,
    FINAL_DRIVE: 2.85,
    WHEEL_RADIUS_M: 0.305,
    IDLE_RPM: 1350,
    REDLINE_RPM: 14500,
    SHIFT_UP_RPM: 13600,
    SHIFT_DOWN_RPM: 6800,
    HALF_WIDTH_M: 0.35,
    HALF_LENGTH_M: 1.04,
    MAX_ROLL_RAD: 0.48,
    STEER_AUTHORITY: 0.92,
    CAM_DIST_OFFSET: -1.15,
    CAM_HEIGHT_OFFSET: -0.25,
    HAS_EXHAUST_FLAMES: true,
    HAS_WIPERS: false,
    IS_DIRECT_DRIVE: false,
  },
  ev: {
    id: 'ev',
    nameJa: 'EV ハイパーカー',
    shortJa: 'EV車',
    taglineJa: '1速直結AWD · 発進〜中速の瞬間トルク＋回生ブレーキ · 300km/h',
    MAX_SPEED_KMH: 300,
    MAX_SPEED_MS: 300 / 3.6,
    MASS_KG: 1780,
    WHEELBASE_M: 2.84,
    DRAG_COEFF_AREA: 0.36,
    AIR_DENSITY: 1.225,
    ROLLING_RESISTANCE: 0.013,
    DOWNFORCE_COEFF: 1.35,
    MAX_ENGINE_FORCE_N: 10200,
    MAX_BRAKE_FORCE_N: 24000,
    GEAR_RATIOS: [1.0] as const,
    FINAL_DRIVE: 7.6,
    WHEEL_RADIUS_M: 0.34,
    IDLE_RPM: 0,
    REDLINE_RPM: 18000,
    SHIFT_UP_RPM: 18000,
    SHIFT_DOWN_RPM: 0,
    HALF_WIDTH_M: 0.95,
    HALF_LENGTH_M: 2.34,
    MAX_ROLL_RAD: 0.032,
    STEER_AUTHORITY: 0.88,
    CAM_DIST_OFFSET: 0.08,
    CAM_HEIGHT_OFFSET: 0,
    HAS_EXHAUST_FLAMES: false,
    HAS_WIPERS: true,
    IS_DIRECT_DRIVE: true,
  },
};

export const CAR_PHYSICS = VEHICLE_SPECS.car;

export const WEATHER_CONFIG: Record<
  ActiveWeather,
  {
    labelJa: string;
    shortJa: string;
    skyColor: number;
    skyZenithColor: number;
    skyHorizonColor: number;
    fogColor: number;
    fogDensity: number;
    sunColor: number;
    sunIntensity: number;
    sunElevation: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    asphaltRoughness: number;
    asphaltEnvIntensity: number;
    roadFriction: number;
    lampIntensity: number;
    headlightsRequired: boolean;
    rainIntensity: number;
    bloomStrength: number;
    exposure: number;
    starIntensity: number;
  }
> = {
  [ActiveWeather.Clear]: {
    labelJa: '晴天・富士晴れ',
    shortJa: '晴天',
    skyColor: 0x7cb9e8,
    skyZenithColor: 0x1e5aa8,
    skyHorizonColor: 0xb6dcf7,
    fogColor: 0xaed4ef,
    fogDensity: 0.001,
    sunColor: 0xfff3de,
    sunIntensity: 2.55,
    sunElevation: 0.58,
    hemiSky: 0x9bd2ff,
    hemiGround: 0x3b4838,
    hemiIntensity: 0.92,
    asphaltRoughness: 0.9,
    asphaltEnvIntensity: 0.14, // Natural matte-porous asphalt, zero fake glow
    roadFriction: 1.05,
    lampIntensity: 0.0,
    headlightsRequired: false,
    rainIntensity: 0.0,
    bloomStrength: 0.0, // No bloom washout in daylight!
    exposure: 0.96,
    starIntensity: 0.0,
  },
  [ActiveWeather.Sunset]: {
    labelJa: '夕暮れ・駿河サンセット',
    shortJa: '夕暮れ',
    skyColor: 0xc86b4c,
    skyZenithColor: 0x262958,
    skyHorizonColor: 0xf48444,
    fogColor: 0xd97d54,
    fogDensity: 0.0014,
    sunColor: 0xff8c42,
    sunIntensity: 2.1,
    sunElevation: 0.14,
    hemiSky: 0xffa776,
    hemiGround: 0x2c2432,
    hemiIntensity: 0.78,
    asphaltRoughness: 0.84,
    asphaltEnvIntensity: 0.2,
    roadFriction: 0.98,
    lampIntensity: 0.75,
    headlightsRequired: true,
    rainIntensity: 0.0,
    bloomStrength: 0.18,
    exposure: 0.96,
    starIntensity: 0.18,
  },
  [ActiveWeather.Night]: {
    labelJa: '夜間・深夜の新東名',
    shortJa: '夜間',
    skyColor: 0x060b18,
    skyZenithColor: 0x02050d,
    skyHorizonColor: 0x101c36,
    fogColor: 0x0b1326,
    fogDensity: 0.0019,
    sunColor: 0x8ea9d9,
    sunIntensity: 0.45,
    sunElevation: 0.38,
    hemiSky: 0x1d3054,
    hemiGround: 0x0c1018,
    hemiIntensity: 0.48,
    asphaltRoughness: 0.78,
    asphaltEnvIntensity: 0.24,
    roadFriction: 0.96,
    lampIntensity: 1.05,
    headlightsRequired: true,
    rainIntensity: 0.0,
    bloomStrength: 0.32,
    exposure: 1.05,
    starIntensity: 1.0,
  },
  [ActiveWeather.Rain]: {
    labelJa: '雨天・ウェット路面',
    shortJa: '雨天',
    skyColor: 0x455364,
    skyZenithColor: 0x283240,
    skyHorizonColor: 0x5c6b7c,
    fogColor: 0x4e5d6e,
    fogDensity: 0.003,
    sunColor: 0xc9d7e6,
    sunIntensity: 1.0,
    sunElevation: 0.45,
    hemiSky: 0x6b7d91,
    hemiGround: 0x1f252c,
    hemiIntensity: 0.78,
    asphaltRoughness: 0.36, // Realistic wet asphalt sheen without glowing mirror
    asphaltEnvIntensity: 0.52,
    roadFriction: 0.72,
    lampIntensity: 0.95,
    headlightsRequired: true,
    rainIntensity: 1.0,
    bloomStrength: 0.24,
    exposure: 0.95,
    starIntensity: 0.0,
  },
  [ActiveWeather.Fog]: {
    labelJa: '濃霧・御殿場霧区間',
    shortJa: '濃霧',
    skyColor: 0x8e99a3,
    skyZenithColor: 0x6e7a86,
    skyHorizonColor: 0xa4afb8,
    fogColor: 0x9aa5af,
    fogDensity: 0.0112,
    sunColor: 0xdde5ed,
    sunIntensity: 1.1,
    sunElevation: 0.45,
    hemiSky: 0xaab4be,
    hemiGround: 0x3a4046,
    hemiIntensity: 0.85,
    asphaltRoughness: 0.7,
    asphaltEnvIntensity: 0.25,
    roadFriction: 0.85,
    lampIntensity: 0.9,
    headlightsRequired: true,
    rainIntensity: 0.15,
    bloomStrength: 0.2,
    exposure: 0.94,
    starIntensity: 0.0,
  },
};

export const CAR_PAINTS: Record<
  CarPaintId,
  { nameJa: string; hex: number; swatch: string; metalness: number; roughness: number }
> = {
  [CarPaintId.ChampionshipWhite]: {
    nameJa: 'チャンピオンシップホワイト',
    hex: 0xdcdfda, // Realistic natural pearl white (won't clip/glow under sunlight)
    swatch: '#f4f5f0',
    metalness: 0.22,
    roughness: 0.24,
  },
  [CarPaintId.BaysideBlue]: {
    nameJa: 'ベイサイドブルー',
    hex: 0x1152ba,
    swatch: '#1158c7',
    metalness: 0.72,
    roughness: 0.24,
  },
  [CarPaintId.ShizuokaRed]: {
    nameJa: '駿河クリムゾン',
    hex: 0xba1c28,
    swatch: '#c91e2b',
    metalness: 0.58,
    roughness: 0.24,
  },
  [CarPaintId.Gunmetal]: {
    nameJa: 'ガンメタリック',
    hex: 0x3b424d,
    swatch: '#3b424d',
    metalness: 0.82,
    roughness: 0.24,
  },
  [CarPaintId.PearlYellow]: {
    nameJa: 'パールイエロー',
    hex: 0xd6a615,
    swatch: '#e6b417',
    metalness: 0.48,
    roughness: 0.24,
  },
};

export const TRAFFIC_PRESETS: Record<
  TrafficDensity,
  { labelJa: string; sameDirCount: number; oncomingCount: number }
> = {
  [TrafficDensity.Light]: { labelJa: '深夜・空いている', sameDirCount: 16, oncomingCount: 10 },
  [TrafficDensity.Realistic]: { labelJa: '現実的（新東名標準）', sameDirCount: 26, oncomingCount: 16 },
  [TrafficDensity.Heavy]: { labelJa: '連休・交通集中', sameDirCount: 38, oncomingCount: 22 },
};

export const TRAFFIC_SPECS: Record<
  TrafficArchetype,
  {
    width: number;
    length: number;
    height: number;
    minSpeedKmh: number;
    maxSpeedKmh: number;
    preferredLanes: number[];
    colors: number[];
  }
> = {
  [TrafficArchetype.KeiWagon]: {
    width: 1.62,
    length: 3.45,
    height: 1.68,
    minSpeedKmh: 98,
    maxSpeedKmh: 112,
    preferredLanes: [0, 1],
    colors: [0xd5dade, 0xbec7cf, 0x8ea7b6, 0xc7b29e, 0x45515e],
  },
  [TrafficArchetype.Sedan]: {
    width: 1.86,
    length: 4.78,
    height: 1.44,
    minSpeedKmh: 114,
    maxSpeedKmh: 122,
    preferredLanes: [0, 1, 2],
    colors: [0x1c222b, 0xd8dce2, 0x737c87, 0x263b54, 0x5c2329],
  },
  [TrafficArchetype.SportsCoupe]: {
    width: 1.92,
    length: 4.58,
    height: 1.32,
    minSpeedKmh: 118,
    maxSpeedKmh: 126,
    preferredLanes: [1, 2],
    colors: [0xb21c26, 0xdadfe5, 0x1d4f91, 0x2a2f36, 0xc98e14],
  },
  [TrafficArchetype.BoxTruck]: {
    width: 2.38,
    length: 8.8,
    height: 3.38,
    minSpeedKmh: 80,
    maxSpeedKmh: 90,
    preferredLanes: [0],
    colors: [0xcad3dc, 0xaab8c4, 0x2f5d8c, 0x3b6e52],
  },
  [TrafficArchetype.PatrolCar]: {
    width: 1.86,
    length: 4.86,
    height: 1.48,
    minSpeedKmh: 118,
    maxSpeedKmh: 120,
    preferredLanes: [1, 2],
    colors: [0xe6eaef],
  },
};

export const LED_BOARD_MESSAGES: string[] = [
  '海老名南JCT(KP0.0)〜豊田東JCT(KP253.2) 全33施設を実距離再現',
  '※現実の高速は原則100km/h（御殿場JCT〜浜松いなさJCT指定区間のみ120km/h・大型90km/h）',
  '左車線から各 SA / PA 構内へ進入して自由移動・駐車できます',
  '追越車線の走り続けは禁止です（300km/hでも走行車線へ）',
  '雨天・濃霧時は路面摩擦低下！車間距離を十分に',
];

export const HUMOROUS_SAFETY_TIPS: { title: string; body: string; tone: 'info' | 'warning' | 'humor' }[] = [
  {
    title: '【公式風おしらせ】現実では法定速度（原則100km/h・指定区間120km/h）を遵守',
    body: 'このゲームの最高速度は300km/hですが、現実の高速道路は原則100km/h（御殿場JCT KP53.3〜浜松いなさJCT KP198.0の指定区間のみ120km/h・大型貨物90km/h）です。実車では安全運転をお願いします！',
    tone: 'humor',
  },
  {
    title: '【SA / PA ご案内】左のランプから構内へ入れます',
    body: '秦野丹沢・駿河湾沼津・静岡・浜松・岡崎など全11か所のSA/PAへ左側から進入し、構内自由走行で駐車(+800pts)＆加速車線から本線合流ができます！',
    tone: 'info',
  },
  {
    title: '【高速隊パトロール中】他車は現実の高速基準で走行中',
    body: '一般の乗用車は現実基準の100〜120km/h、大型トラックは90km/h基準で走行しています。現実で300km/h出すと一発で免停＋裁判＋ニュース速報コースです。',
    tone: 'warning',
  },
  {
    title: '【雨天時の制動距離に注意】',
    body: 'ウェット路面ではタイヤのグリップが約30%低下します。物理サスペンションが荷重移動を再現中なので300km/hからのフルブレーキングは手前から！',
    tone: 'warning',
  },
];

export const ULTRA_GRAPHICS_SETTINGS: GraphicsSettings = {
  highResAA: true,
  shadows: true,
  bloom: true,
  godRays: true,
  anamorphicFlare: true,
  motionBlur: true,
  raindropLens: true,
  roadPuddles: true,
  skyAndTerrainDetail: true,
  dynamicReflections: true,
  particlesAndWind: true,
  headlightSpots: true,
};

export const IGPU_GRAPHICS_SETTINGS: GraphicsSettings = {
  highResAA: false,
  shadows: true,
  bloom: true,
  godRays: true,
  anamorphicFlare: true,
  motionBlur: true,
  raindropLens: true,
  roadPuddles: true,
  skyAndTerrainDetail: true,
  dynamicReflections: true,
  particlesAndWind: true,
  headlightSpots: true,
};

export const STANDARD_GRAPHICS_SETTINGS: GraphicsSettings = {
  highResAA: false,
  shadows: false,
  bloom: false,
  godRays: false,
  anamorphicFlare: false,
  motionBlur: false,
  raindropLens: false,
  roadPuddles: false,
  skyAndTerrainDetail: false,
  dynamicReflections: false,
  particlesAndWind: false,
  headlightSpots: false,
};

export const GRAPHICS_FEATURE_ITEMS: {
  key: GraphicsFeatureKey;
  label: string;
  desc: string;
  igpuFriendly: boolean;
}[] = [
  { key: 'shadows', label: 'リアル影（シャドウ）', desc: '車両・高架・看板のソフトシャドウ', igpuFriendly: true },
  { key: 'bloom', label: 'HDRブルーム発光', desc: 'ヘッドライト・テール・太陽光の輝き', igpuFriendly: true },
  { key: 'godRays', label: '太陽光芒（ゴッドレイ）', desc: '3D太陽からのボリューム光線', igpuFriendly: true },
  { key: 'roadPuddles', label: '路面PBR・水たまり波紋', desc: '雨天ミラー反射・水滴波紋・質感', igpuFriendly: true },
  { key: 'anamorphicFlare', label: '水平レンズフレア', desc: 'ライトの映画風アナモルフィック光条', igpuFriendly: true },
  { key: 'raindropLens', label: '雨天水滴レンズ屈折', desc: 'フロント視界の水滴＆光のボケ', igpuFriendly: true },
  { key: 'motionBlur', label: '高速モーションブラー', desc: '140km/h以上の周辺残像＆色収差', igpuFriendly: true },
  { key: 'skyAndTerrainDetail', label: '多層雲・天の川・地形', desc: 'FBM立体雲・星空・茶畑シェーダー', igpuFriendly: true },
  { key: 'dynamicReflections', label: '動的ボディ映り込み', desc: '街灯・トンネル・空の車体反射更新', igpuFriendly: true },
  { key: 'particlesAndWind', label: 'GPU水煙・風切り線', desc: 'タイヤ水煙ミスト＆高速気流ライン', igpuFriendly: true },
  { key: 'headlightSpots', label: '実光ライト＆リム光', desc: '前照灯スポット照射＆車体輪郭光', igpuFriendly: true },
  { key: 'highResAA', label: '超高解像度・MSAA', desc: '高DPR描画＆マルチサンプル平滑化', igpuFriendly: false },
];
