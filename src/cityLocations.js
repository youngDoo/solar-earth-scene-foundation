export const CITY_LOCATIONS = [
  { name: '北京', latitude: 39.9042, longitude: 116.4074, aliases: ['beijing', 'peking', '北京市'] },
  { name: '上海', latitude: 31.2304, longitude: 121.4737, aliases: ['shanghai', '上海市'] },
  { name: '杭州', latitude: 30.2741, longitude: 120.1551, aliases: ['hangzhou', '杭州市'] },
  { name: '广州', latitude: 23.1291, longitude: 113.2644, aliases: ['guangzhou', 'canton', '广州市'] },
  { name: '深圳', latitude: 22.5431, longitude: 114.0579, aliases: ['shenzhen', '深圳市'] },
  { name: '成都', latitude: 30.5728, longitude: 104.0668, aliases: ['chengdu', '成都市'] },
  { name: '西安', latitude: 34.3416, longitude: 108.9398, aliases: ['xian', "xi'an", '西安市'] },
  { name: '香港', latitude: 22.3193, longitude: 114.1694, aliases: ['hong kong', 'hongkong', '香港特别行政区'] },
  { name: '台北', latitude: 25.0330, longitude: 121.5654, aliases: ['taipei', '臺北', '台北市'] },
  { name: '东京', latitude: 35.6762, longitude: 139.6503, aliases: ['tokyo', '東京'] },
  { name: '首尔', latitude: 37.5665, longitude: 126.9780, aliases: ['seoul', '서울'] },
  { name: '新加坡', latitude: 1.3521, longitude: 103.8198, aliases: ['singapore'] },
  { name: '伦敦', latitude: 51.5072, longitude: -0.1276, aliases: ['london'] },
  { name: '巴黎', latitude: 48.8566, longitude: 2.3522, aliases: ['paris'] },
  { name: '莫斯科', latitude: 55.7558, longitude: 37.6173, aliases: ['moscow', 'москва'] },
  { name: '迪拜', latitude: 25.2048, longitude: 55.2708, aliases: ['dubai'] },
  { name: '纽约', latitude: 40.7128, longitude: -74.0060, aliases: ['new york', 'new york city', 'nyc'] },
  { name: '洛杉矶', latitude: 34.0522, longitude: -118.2437, aliases: ['los angeles', 'la'] },
  { name: '旧金山', latitude: 37.7749, longitude: -122.4194, aliases: ['san francisco', 'sf'] },
  { name: '多伦多', latitude: 43.6532, longitude: -79.3832, aliases: ['toronto'] },
  { name: '悉尼', latitude: -33.8688, longitude: 151.2093, aliases: ['sydney'] },
  { name: '墨尔本', latitude: -37.8136, longitude: 144.9631, aliases: ['melbourne'] },
  { name: '开罗', latitude: 30.0444, longitude: 31.2357, aliases: ['cairo'] },
  { name: '约翰内斯堡', latitude: -26.2041, longitude: 28.0473, aliases: ['johannesburg'] },
  { name: '里约热内卢', latitude: -22.9068, longitude: -43.1729, aliases: ['rio de janeiro', 'rio'] },
  { name: '圣保罗', latitude: -23.5558, longitude: -46.6396, aliases: ['sao paulo', 'são paulo'] },
];

export function normalizeCityQuery(value) {
  return String(value || '')
    .trim()
    .replace(/[\u3000\s]+/g, ' ')
    .replace(/市$/u, '')
    .toLowerCase();
}

export function findCityByName(value) {
  const query = normalizeCityQuery(value);
  if (!query) return null;
  return CITY_LOCATIONS.find((city) => {
    const names = [city.name, ...(city.aliases || [])].map(normalizeCityQuery);
    return names.includes(query);
  }) || null;
}
