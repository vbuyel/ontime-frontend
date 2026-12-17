import type { MarketBusiness, MarketService } from "./api";

/** Curated catalog photos for unique service cards and fallback business covers. */
export type CatalogPhoto = {
  src: string;
  credit: string;
  page: string;
};

const photo = (id: string, credit: string, page: string): CatalogPhoto => ({
  src: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=82`,
  credit,
  page,
});

export const UNSPLASH_PHOTOS = {
  womenHaircut: photo(
    "photo-1711274094763-ff442e4719ef",
    "Daria Andriianova",
    "https://unsplash.com/photos/a-woman-cutting-her-hair-with-a-pair-of-scissors-qUXoDVRfFww",
  ),
  hairCare: photo(
    "photo-1717160675643-53a7a2ebaa9f",
    "QUENTIN Mahe",
    "https://unsplash.com/photos/a-woman-getting-her-hair-washed-in-a-salon-JZxYImAay2Y",
  ),
  hairStyling: photo(
    "photo-1701976333339-1d41dad8138b",
    "Zoe Applbaum",
    "https://unsplash.com/photos/a-woman-getting-her-hair-styled-by-a-hair-stylist-j0143fogXSg",
  ),
  barber: photo(
    "photo-1791090411636-01575a66519c",
    "John Rodriguez",
    "https://unsplash.com/photos/barber-cutting-hair-in-salon-b7uhpkv7yhQ",
  ),
  beard: photo(
    "photo-1599011176306-4a96f1516d4d",
    "Mr Shave",
    "https://unsplash.com/photos/barber-trimming-beard-in-salon-4k60yfGy7fU",
  ),
  clinic: photo(
    "photo-1631217868264-e5b90bb7e133",
    "Vitaly Gariev",
    "https://unsplash.com/photos/doctor-consults-with-patient-in-medical-office-iyeUwItlIPk",
  ),
  bloodTest: photo(
    "photo-1579154341184-22069e4614d2",
    "National Cancer Institute",
    "https://unsplash.com/photos/clear-glass-test-tubes-egT3xtDu9DQ",
  ),
  fitness: photo(
    "photo-1546483875-ad9014c88eba",
    "CATHY PHAM",
    "https://unsplash.com/photos/woman-using-dumbbells-3jAN9InapQI",
  ),
  auto: photo(
    "photo-1792793178803-455e5a544867",
    "Mustafa Sheikhmouss",
    "https://unsplash.com/photos/mechanic-repairing-car-in-workshop-e-szzgHNNCs",
  ),
  repair: photo(
    "photo-1783587616528-a37972228563",
    "Annie Spratt",
    "https://unsplash.com/photos/hammer-and-drill-on-window-sill-during-repair-1j0NFW5fZUI",
  ),
  photoStudio: photo(
    "photo-1758613656365-5195c3b96ba3",
    "Vitaly Gariev",
    "https://unsplash.com/photos/woman-holding-a-professional-camera-in-a-studio-Rif_kPfCoGs",
  ),
  petGrooming: photo(
    "photo-1625279138876-8910c2af9a30",
    "Reba Spike",
    "https://unsplash.com/photos/person-holding-white-and-brown-long-fur-cat-4y7030O1XPQ",
  ),
  razorShave: photo(
    "photo-1733995471058-3d6ff2013de3",
    "Victor Sirbu",
    "https://unsplash.com/photos/a-man-getting-his-hair-cut-by-a-barber-TGdKH24tX7I",
  ),
  ultrasound: photo(
    "photo-1706065264583-55f1a8549769",
    "Bagoes Ilhamy",
    "https://unsplash.com/photos/a-couple-of-people-that-are-in-a-room-akrNKKqEQAI",
  ),
  groupFitness: photo(
    "photo-1785861534635-5ec39c05acc6",
    "Sum Sum",
    "https://unsplash.com/photos/three-people-doing-lunges-with-dumbbells-in-a-gym-CTDKI038S9Q",
  ),
  oilChange: photo(
    "photo-1795575634451-008d3ec9982c",
    "Erik Mclean",
    "https://unsplash.com/photos/hand-installing-black-car-oil-filter-U4orI39Fd0E",
  ),
  tireChange: photo(
    "photo-1753496065273-9637a3788b48",
    "Frankie Cordoba",
    "https://unsplash.com/photos/mechanic-fixing-a-car-tire-inside-a-garage-Pw31nry006Y",
  ),
  faucetRepair: photo(
    "photo-1661044437616-71100c9f638e",
    "Henry Kobutra",
    "https://unsplash.com/photos/a-sink-with-a-faucet-Wch5uxE6ncM",
  ),
  familyPhoto: photo(
    "photo-1758613654240-e531842faea6",
    "Vitaly Gariev",
    "https://unsplash.com/photos/photographer-taking-picture-of-woman-in-studio-3-oqCeqMwA0",
  ),
  dogGrooming: photo(
    "photo-1789846958815-3bc8a39c69d4",
    "Helena Lopes",
    "https://unsplash.com/photos/white-poodle-with-red-bows-jGsmwl3piMc",
  ),
} satisfies Record<string, CatalogPhoto>;

const textOfBusiness = (business: MarketBusiness) =>
  `${business.name} ${business.description} ${business.categories.map((category) => `${category.slug} ${category.name}`).join(" ")}`.toLocaleLowerCase("ru-RU");

/** Picks a relevant image by business name and category; an uploaded cover always takes precedence. */
export function photoForBusiness(business: MarketBusiness): CatalogPhoto | null {
  const text = textOfBusiness(business);
  if (/фотостуд|фото|photograph|photography|photo studio|съ[её]мк/.test(text)) return UNSPLASH_PHOTOS.photoStudio;
  if (/грум|животн|ветерин|зоосалон|pet|animal|cat|dog/.test(text)) return UNSPLASH_PHOTOS.petGrooming;
  if (/барбер|бород|barber/.test(text)) return UNSPLASH_PHOTOS.beard;
  if (/beauty|красот|салон|парикмах/.test(text)) return UNSPLASH_PHOTOS.womenHaircut;
  if (/sport|fitness|фитнес|спорт/.test(text)) return UNSPLASH_PHOTOS.fitness;
  if (/auto|авто|автосервис|автомобил/.test(text)) return UNSPLASH_PHOTOS.auto;
  if (/repair|household|ремонт|строитель|бытов|мастер на час/.test(text)) return UNSPLASH_PHOTOS.repair;
  if (/health|медицин|здоров|клиник|медицин/.test(text)) return UNSPLASH_PHOTOS.clinic;
  return null;
}

/**
 * A curated pool of distinct service photos. The order is only a fallback;
 * known service names get the most relevant photo first.
 */
const SERVICE_PHOTO_POOL: CatalogPhoto[] = [
  UNSPLASH_PHOTOS.womenHaircut,
  UNSPLASH_PHOTOS.hairCare,
  UNSPLASH_PHOTOS.hairStyling,
  UNSPLASH_PHOTOS.barber,
  UNSPLASH_PHOTOS.beard,
  UNSPLASH_PHOTOS.razorShave,
  UNSPLASH_PHOTOS.clinic,
  UNSPLASH_PHOTOS.ultrasound,
  UNSPLASH_PHOTOS.bloodTest,
  UNSPLASH_PHOTOS.fitness,
  UNSPLASH_PHOTOS.groupFitness,
  UNSPLASH_PHOTOS.auto,
  UNSPLASH_PHOTOS.oilChange,
  UNSPLASH_PHOTOS.tireChange,
  UNSPLASH_PHOTOS.repair,
  UNSPLASH_PHOTOS.faucetRepair,
  UNSPLASH_PHOTOS.photoStudio,
  UNSPLASH_PHOTOS.familyPhoto,
  UNSPLASH_PHOTOS.dogGrooming,
  UNSPLASH_PHOTOS.petGrooming,
];

/** Returns a preferred photo for the concrete service, not just its business category. */
function preferredPhotoForService(service: MarketService): CatalogPhoto | undefined {
  const title = service.title.toLocaleLowerCase("ru-RU");

  // Animals first: dog haircuts also contain the word "стрижка".
  if (/кошк|кот|cat/.test(title)) return UNSPLASH_PHOTOS.petGrooming;
  if (/собак|п[её]с|dog|грум/.test(title)) return UNSPLASH_PHOTOS.dogGrooming;

  if (/семейн|family/.test(title)) return UNSPLASH_PHOTOS.familyPhoto;
  if (/фото|фотограф|портрет|фотосесс|съ[её]мк|photograph/.test(title)) return UNSPLASH_PHOTOS.photoStudio;

  if (/узи|ультразвук|ultrasound/.test(title)) return UNSPLASH_PHOTOS.ultrasound;
  if (/анализ|кров|лаборатор/.test(title)) return UNSPLASH_PHOTOS.bloodTest;
  if (/терапевт|при[её]м врач|консультац/.test(title)) return UNSPLASH_PHOTOS.clinic;

  if (/группов|group/.test(title)) return UNSPLASH_PHOTOS.groupFitness;
  if (/персональн|индивидуальн|трениров|тренер|fitness/.test(title)) return UNSPLASH_PHOTOS.fitness;

  if (/шиномонтаж|шины|колес|tire/.test(title)) return UNSPLASH_PHOTOS.tireChange;
  if (/масл|oil|фильтр/.test(title)) return UNSPLASH_PHOTOS.oilChange;
  if (/диагностик|ходов|авто|двигател/.test(title)) return UNSPLASH_PHOTOS.auto;

  if (/смесител|сантех|кран|faucet/.test(title)) return UNSPLASH_PHOTOS.faucetRepair;
  if (/розетк|электрик|провод|ремонт/.test(title)) return UNSPLASH_PHOTOS.repair;

  if (/брить|бритв|shav/.test(title)) return UNSPLASH_PHOTOS.razorShave;
  if (/бород|beard/.test(title)) return UNSPLASH_PHOTOS.beard;
  if (/мужск|мужчин|barber/.test(title)) return UNSPLASH_PHOTOS.barber;
  if (/окраш|цвет волос|колор/.test(title)) return UNSPLASH_PHOTOS.hairCare;
  if (/уклад|прич[её]ск|завив/.test(title)) return UNSPLASH_PHOTOS.hairStyling;
  if (/женск|женщин|стрижк/.test(title)) return UNSPLASH_PHOTOS.womenHaircut;

  // Fall back to the business category; the allocator below prevents duplicates.
  return photoForBusiness(service.business) ?? undefined;
}

/**
 * Assigns a different Unsplash image to every service currently shown in the catalog.
 * Existing assignments remain stable when another page is appended, because the
 * catalog preserves the order of already loaded pages.
 */
export function photosForServices(services: MarketService[]): Map<number, CatalogPhoto> {
  const used = new Set<string>();
  const result = new Map<number, CatalogPhoto>();

  for (const service of services) {
    const preferred = preferredPhotoForService(service);
    const selected = [preferred, ...SERVICE_PHOTO_POOL].find((candidate) => candidate && !used.has(candidate.src));
    if (!selected) continue;

    used.add(selected.src);
    result.set(service.id, selected);
  }

  return result;
}
