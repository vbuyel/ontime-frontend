import {
  api,
  type MarketBusiness,
  type MarketCategory,
  type MarketCity,
  type MarketSearchParams,
  type MarketSearchResponse,
  type MarketService,
  type MarketServicesResponse,
  type PublicOrg,
} from "./api";
import { minskDate } from "./format";
import { photoForBusiness } from "./unsplashPhotos";

/**
 * The catalog reads `/api/market/*`. With `VITE_MOCK_CATALOG=1` in `.env.local` it uses the fake data below instead
 * (no backend needed). The service showcase (`/market/services`) and the place / price / rating filters are not in the
 * backend docs yet: the requests carry them as query parameters, and the mock below shows how they are meant to behave.
 * Delete the MOCK part and the `MOCK` checks once the backend answers all of it.
 */
const MOCK = import.meta.env.VITE_MOCK_CATALOG === "1";

/** Stations and stops offered in the place filter (Minsk). */
export const METRO = ["Институт культуры", "Площадь Ленина", "Октябрьская", "Площадь Победы", "Площадь Якуба Коласа", "Академия наук", "Московская", "Восток", "Уручье"];
export const STOPS = ["Немига", "Площадь Победы", "Октябрьская площадь", "Академия наук", "Тимирязева", "Купаловская"];

export const fetchCities = () => (MOCK ? Promise.resolve(CITIES) : api<MarketCity[]>("/market/cities"));
export const fetchCategories = () => (MOCK ? Promise.resolve(CATEGORIES) : api<MarketCategory[]>("/market/categories"));

const query = (params: MarketSearchParams) => {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "" && !Number.isNaN(value)) result.set(key, String(value));
  return result;
};

export function searchBusinesses(params: MarketSearchParams): Promise<MarketSearchResponse> {
  return MOCK ? Promise.resolve(mockSearch(params)) : api<MarketSearchResponse>(`/market/search?${query(params)}`);
}

export function searchServices(params: MarketSearchParams): Promise<MarketServicesResponse> {
  return MOCK ? Promise.resolve(mockServices(params)) : api<MarketServicesResponse>(`/market/services?${query(params)}`);
}

/* ---- MOCK ---- */

const CITIES: MarketCity[] = [
  { slug: "minsk", name: "Минск" },
  { slug: "gomel", name: "Гомель" },
  { slug: "brest", name: "Брест" },
  { slug: "vitebsk", name: "Витебск" },
  { slug: "grodno", name: "Гродно" },
  { slug: "mogilev", name: "Могилёв" },
];
const CATEGORIES: MarketCategory[] = [
  ["beauty", "Красота"],
  ["health", "Медицина и здоровье"],
  ["sport", "Спорт и фитнес"],
  ["auto", "Авто"],
  ["repair", "Ремонт и строительство"],
  ["education", "Образование"],
  ["household", "Бытовые услуги"],
  ["legal-finance", "Юридические и финансовые услуги"],
  ["photo-video", "Фото и видео"],
  ["leisure", "Досуг"],
  ["pets", "Животные"],
  ["other", "Прочее"],
].map(([slug, name], i) => ({ slug, name, position: i + 1 }));

const at = (days: number, hour: number) => `${minskDate(days)}T${String(hour).padStart(2, "0")}:00:00+03:00`;
const city = (slug: string) => CITIES.find((item) => item.slug === slug)!;
const cat = (slug: string, primary = true) => ({ slug, name: CATEGORIES.find((item) => item.slug === slug)!.name, is_primary: primary });
type Place = Pick<MarketBusiness, "district" | "metro" | "stops" | "lat" | "lng">;
const place = (district: string | null, metro: string | null, stops: string[], lat: number, lng: number): Place => ({ district, metro, stops, lat, lng });

const BUSINESSES: MarketBusiness[] = [
  { id: 1, name: "Салон Шарм", slug: "salon-sharm", description: "Стрижки, окрашивание и уход в центре Минска.", address: "г. Минск, пр-т Независимости, 25", city: city("minsk"), categories: [cat("beauty")], min_price: "35.00", rating: 4.8, reviews_count: 24, cover_url: null, nearest_slot: at(0, 15), is_promoted: true, published_at: "2026-12-01T12:00:00Z", ...place("Центральный", "Октябрьская", ["Октябрьская площадь"], 53.9008, 27.5612) },
  { id: 2, name: "Барбершоп Борода", slug: "borod-barber", description: "Мужские стрижки и уход за бородой.", address: "г. Минск, ул. Немига, 5", city: city("minsk"), categories: [cat("beauty")], min_price: "30.00", rating: 4.6, reviews_count: 12, cover_url: null, nearest_slot: at(0, 17), is_promoted: false, published_at: "2026-11-28T12:00:00Z", ...place("Центральный", "Немига", ["Немига"], 53.9045, 27.5545) },
  { id: 3, name: "Клиника Здоровье+", slug: "zdorovie-plus", description: "Приём терапевта и узких специалистов, анализы.", address: "г. Гомель, ул. Советская, 12", city: city("gomel"), categories: [cat("health")], min_price: "50.00", rating: 4.9, reviews_count: 41, cover_url: null, nearest_slot: at(1, 9), is_promoted: false, published_at: "2026-11-20T12:00:00Z", ...place("Центральный", null, ["Советская"], 52.4345, 30.9754) },
  { id: 4, name: "Фитнес-студия Ритм", slug: "ritm-fitness", description: "Групповые занятия и персональные тренировки.", address: "г. Брест, бул. Космонавтов, 8", city: city("brest"), categories: [cat("sport"), cat("health", false)], min_price: "20.00", rating: null, reviews_count: 1, cover_url: null, nearest_slot: at(0, 19), is_promoted: false, published_at: "2026-12-03T12:00:00Z", ...place("Московский", null, ["Космонавтов"], 52.0976, 23.7341) },
  { id: 5, name: "АвтоСервис Мотор", slug: "motor-service", description: "Диагностика, замена масла, шиномонтаж.", address: "г. Минск, ул. Тимирязева, 65", city: city("minsk"), categories: [cat("auto")], min_price: "25.00", rating: 4.4, reviews_count: 9, cover_url: null, nearest_slot: at(2, 10), is_promoted: false, published_at: "2026-11-15T12:00:00Z", ...place("Советский", "Академия наук", ["Тимирязева"], 53.9215, 27.6094) },
  { id: 6, name: "Мастер на час", slug: "master-na-chas", description: "Электрика, сантехника, мелкий ремонт.", address: "г. Витебск, пр-т Фрунзе, 3", city: city("vitebsk"), categories: [cat("repair"), cat("household", false)], min_price: "40.00", rating: 4.7, reviews_count: 18, cover_url: null, nearest_slot: at(1, 12), is_promoted: false, published_at: "2026-11-10T12:00:00Z", ...place("Центральный", null, ["Фрунзе"], 55.1904, 30.2049) },
  { id: 7, name: "Фотостудия Кадр", slug: "kadr-studio", description: "Семейные и портретные съёмки в студии.", address: "г. Минск, ул. Купаловская, 7", city: city("minsk"), categories: [cat("photo-video")], min_price: "60.00", rating: null, reviews_count: 0, cover_url: null, nearest_slot: null, is_promoted: false, published_at: "2026-12-04T12:00:00Z", ...place("Центральный", "Площадь Ленина", ["Купаловская"], 53.8999, 27.5586) },
  { id: 8, name: "Груминг Лапки", slug: "lapki-grooming", description: "Стрижка и купание собак и кошек.", address: "г. Минск, пр-т Победителей, 20", city: city("minsk"), categories: [cat("pets")], min_price: "45.00", rating: 5, reviews_count: 7, cover_url: null, nearest_slot: at(3, 11), is_promoted: false, published_at: "2026-11-05T12:00:00Z", ...place("Заводской", "Площадь Победы", ["Площадь Победы"], 53.9091, 27.5486) },
];

const SERVICES: [business: number, title: string, minutes: number, price: number][] = [
  [1, "Женская стрижка", 60, 45], [1, "Окрашивание", 150, 120], [1, "Укладка", 45, 35],
  [2, "Мужская стрижка", 45, 30], [2, "Моделирование бороды", 30, 25], [2, "Королевское бритьё", 40, 40],
  [3, "Приём терапевта", 30, 50], [3, "УЗИ", 30, 70], [3, "Общий анализ крови", 15, 20],
  [4, "Персональная тренировка", 60, 40], [4, "Групповое занятие", 60, 20],
  [5, "Диагностика ходовой", 40, 25], [5, "Замена масла", 30, 30], [5, "Шиномонтаж", 60, 60],
  [6, "Замена розетки", 30, 40], [6, "Установка смесителя", 60, 55],
  [7, "Портретная съёмка", 60, 60], [7, "Семейная съёмка", 90, 110],
  [8, "Стрижка собаки", 90, 45], [8, "Купание кошки", 45, 35],
];

/** Demo employees used only when the matching fake catalog business is opened. */
const DEMO_STAFF: Record<number, string[]> = {
  1: ["Анастасия", "Екатерина"],
  2: ["Александр", "Дмитрий"],
  3: ["Елена", "Ольга"],
  4: ["Анна", "Ирина"],
  5: ["Сергей", "Андрей"],
  6: ["Алексей", "Павел"],
  7: ["Виктория", "Мария"],
  8: ["Дарья", "Полина"],
};

/**
 * Returns a full demo profile for one of the fake catalog cards.
 * It is deliberately enabled only with VITE_MOCK_CATALOG=1, so real businesses
 * continue to load from the backend and are never replaced with demo content.
 */
export function getDemoPublicOrg(slug: string): PublicOrg | undefined {
  if (!MOCK) return undefined;
  const business = BUSINESSES.find((item) => item.slug === slug);
  if (!business) return undefined;

  const services = SERVICES.flatMap(([businessId, title, duration_min, amount], index) =>
    businessId === business.id
      ? [{ id: index + 1, title, duration_min, price: amount.toFixed(2), is_active: true }]
      : [],
  );
  const serviceIds = services.map((item) => item.id);
  const cover = photoForBusiness(business);
  const staff = (DEMO_STAFF[business.id] ?? ["Демо-мастер"]).map((name, index) => ({
    id: business.id * 100 + index + 1,
    name,
    service_ids: serviceIds,
  }));

  return {
    name: business.name,
    slug: business.slug,
    description: business.description,
    address: business.address,
    phone: null,
    city: business.city ? { id: business.id, name: business.city.name, slug: business.city.slug } : null,
    categories: business.categories.map((category, index) => ({
      id: business.id * 100 + index + 1,
      name: category.name,
      slug: category.slug,
      is_primary: category.is_primary,
    })),
    photos: cover ? [{ id: business.id, url: cover.src, position: 0, width: 1200, height: 800 }] : [],
    services,
    staff,
    rating: business.rating,
    reviews_count: business.reviews_count,
    ai_voice: false,
    telegram_bot_url: null,
    is_demo: true,
  };
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const kmBetween = (a: [number, number], b: [number, number]) => {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/** The place and rating part of the filter; `price` is checked by the caller because a business and a service price differently. */
function matchesBusiness(item: MarketBusiness, p: MarketSearchParams) {
  const area = p.area?.trim().toLowerCase();
  return (
    (!p.city || item.city?.slug === p.city) &&
    (!p.category || item.categories.some((c) => c.slug === p.category)) &&
    (!area || `${item.address ?? ""} ${item.district ?? ""}`.toLowerCase().includes(area)) &&
    (!p.metro || item.metro === p.metro) &&
    (!p.stop || item.stops?.includes(p.stop)) &&
    (!p.rating_min || (item.rating !== null && item.rating >= p.rating_min)) &&
    (!p.date || item.nearest_slot !== null)
  );
}

/** With coordinates the distance is added and the nearest come first. */
function withDistance<T extends { business: MarketBusiness }>(rows: T[], p: MarketSearchParams, pick: (row: T) => MarketBusiness, set: (row: T, km: number | null) => T) {
  if (p.lat === undefined || p.lng === undefined) return rows;
  const from: [number, number] = [p.lat, p.lng];
  const dist = (b: MarketBusiness) => (b.lat != null && b.lng != null ? Math.round(kmBetween(from, [b.lat, b.lng]) * 10) / 10 : null);
  const out = rows.map((row) => set(row, dist(pick(row))));
  return p.sort === "nearest" ? out.sort((a, b) => (dist(pick(a)) ?? 1e9) - (dist(pick(b)) ?? 1e9)) : out;
}

function mockSearch(p: MarketSearchParams): MarketSearchResponse {
  const { page = 1, limit = 20 } = p;
  const text = p.q?.trim().toLowerCase();
  const found = BUSINESSES.filter(
    (item) =>
      matchesBusiness(item, p) &&
      (!text || item.name.toLowerCase().includes(text) || item.description.toLowerCase().includes(text) || item.categories.some((c) => c.name.toLowerCase().includes(text)) || SERVICES.some(([id, title]) => id === item.id && title.toLowerCase().includes(text))) &&
      (p.price_min === undefined || (item.min_price !== null && Number(item.min_price) >= p.price_min)) &&
      (p.price_max === undefined || (item.min_price !== null && Number(item.min_price) <= p.price_max)),
  );
  const ordered = withDistance(found.map((business) => ({ business })), p, (row) => row.business, (row, km) => ({ business: { ...row.business, distance_km: km } })).map((row) => row.business);
  return { items: ordered.slice((page - 1) * limit, page * limit), total: ordered.length, page, limit, has_more: page * limit < ordered.length, date_filter_applied: Boolean(p.date) };
}

function mockServices(p: MarketSearchParams): MarketServicesResponse {
  const { page = 1, limit = 20 } = p;
  const text = p.q?.trim().toLowerCase();
  const rows = SERVICES.flatMap(([businessId, title, duration_min, price], i) => {
    const business = BUSINESSES.find((item) => item.id === businessId)!;
    const hit =
      matchesBusiness(business, p) &&
      (!text || title.toLowerCase().includes(text) || business.name.toLowerCase().includes(text) || business.categories.some((c) => c.name.toLowerCase().includes(text))) &&
      (p.price_min === undefined || price >= p.price_min) &&
      (p.price_max === undefined || price <= p.price_max);
    return hit ? [{ id: i + 1, title, duration_min, price: price.toFixed(2), business }] : [];
  });
  const ordered = withDistance(rows, p, (row) => row.business, (row, km): MarketService => ({ ...row, business: { ...row.business, distance_km: km } }));
  return { items: ordered.slice((page - 1) * limit, page * limit), total: ordered.length, page, limit, has_more: page * limit < ordered.length };
}