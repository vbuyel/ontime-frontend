import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { MarketBusiness, MarketSearchParams, MarketService } from "../../api";
import { AccountLinks } from "../../components/AccountLinks";
import { Aura } from "../../components/Aura";
import { Chips } from "../../components/Chips";
import { Rating } from "../../components/Stars";
import { METRO, STOPS, fetchCategories, fetchCities, searchBusinesses, searchServices } from "../../catalog";
import { dayOf, minskDate, money, timeOf } from "../../format";
import { photoForBusiness, photosForServices, type CatalogPhoto } from "../../unsplashPhotos";

type View = "services" | "businesses";
const VIEWS: [View, string][] = [
  ["services", "Услуги"],
  ["businesses", "Бизнесы"],
];
const RATINGS: [string, string][] = [
  ["", "Любой"],
  ["3", "от 3 ★"],
  ["4", "от 4 ★"],
  ["5", "5 ★"],
];
const FILTER_KEYS = ["city", "category", "date", "area", "metro", "stop", "price_min", "price_max", "rating_min", "lat"];

/**
 * `/catalog`, the client's main screen: a showcase of all services and a list of businesses.
 * Filters (text, city, category, day, place, price, rating, nearest) live in the address, so a search can be shared.
 */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const [geoError, setGeoError] = useState("");
  const view: View = params.get("view") === "businesses" ? "businesses" : "services";
  const number = (key: string) => (params.get(key) ? Number(params.get(key)) : undefined);
  const filters: MarketSearchParams = {
    q: params.get("q") ?? "",
    city: params.get("city") ?? "",
    category: params.get("category") ?? "",
    date: params.get("date") ?? "",
    area: params.get("area") ?? "",
    metro: params.get("metro") ?? "",
    stop: params.get("stop") ?? "",
    price_min: number("price_min"),
    price_max: number("price_max"),
    rating_min: number("rating_min"),
    lat: number("lat"),
    lng: number("lng"),
  };
  if (filters.lat !== undefined) filters.sort = "nearest";
  const active = FILTER_KEYS.filter((key) => params.has(key)).length;
  const near = params.has("lat");

  const cities = useQuery({ queryKey: ["market", "cities"], queryFn: fetchCities, staleTime: Infinity });
  const categories = useQuery({ queryKey: ["market", "categories"], queryFn: fetchCategories, staleTime: Infinity });

  /** Changes some parameters and keeps the rest; `null` removes one. */
  const update = (patch: Record<string, string | null>) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(patch)) value === null || value === "" ? next.delete(key) : next.set(key, value);
      return next;
    });
  const apply = (form: HTMLFormElement) => {
    const data = new FormData(form);
    update(Object.fromEntries(["q", "city", "date", "area", "metro", "stop", "price_min", "price_max"].map((key) => [key, String(data.get(key) ?? "").trim()])));
  };
  const locate = () => {
    setGeoError("");
    if (near) return update({ lat: null, lng: null });
    if (!navigator.geolocation) return setGeoError("Браузер не умеет определять местоположение.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => update({ lat: coords.latitude.toFixed(5), lng: coords.longitude.toFixed(5) }),
      () => setGeoError("Не удалось определить, где вы находитесь. Разрешите доступ к геолокации в браузере."),
      { timeout: 10_000 },
    );
  };

  return (
    <main className="catalog">
      <header className="catalog-top">
        <Aura />
        <div className="catalog-bar">
          <a className="logo" href="/landing.html">
            On<b>Time</b>
          </a>
          <AccountLinks />
        </div>
        <h1>Витрина услуг</h1>
        <form className="catalog-search" key={params.toString()} onSubmit={(e) => (e.preventDefault(), apply(e.currentTarget))} onChange={(e) => e.target instanceof HTMLSelectElement && apply(e.currentTarget)}>
          <input name="q" type="search" placeholder="Услуга, бизнес или категория" defaultValue={filters.q} maxLength={100} aria-label="Поиск" />
          <select name="city" defaultValue={filters.city} aria-label="Город">
            <option value="">Все города</option>
            {cities.data?.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.name}
              </option>
            ))}
          </select>
          <input name="date" type="date" min={minskDate()} max={minskDate(30)} defaultValue={filters.date} aria-label="Свободное время на дату" title="Свободное время на дату" />
          <button className="btn primary">Найти</button>

          <details className="filters" open={typeof matchMedia === "function" && matchMedia("(min-width: 861px)").matches}>
            <summary>
              Фильтры{active > 0 && <span className="badge ok">{active}</span>}
            </summary>
            <fieldset>
              <legend>Место</legend>
              <input name="area" placeholder="Улица или район" defaultValue={filters.area} maxLength={100} aria-label="Улица или район" />
              <select name="metro" defaultValue={filters.metro} aria-label="Метро">
                <option value="">Любое метро</option>
                {METRO.map((station) => (
                  <option key={station}>{station}</option>
                ))}
              </select>
              <select name="stop" defaultValue={filters.stop} aria-label="Остановка">
                <option value="">Любая остановка</option>
                {STOPS.map((stop) => (
                  <option key={stop}>{stop}</option>
                ))}
              </select>
              <button type="button" className={`btn${near ? " primary" : ""}`} aria-pressed={near} onClick={locate}>
                {near ? "Рядом со мной ✓" : "Рядом со мной"}
              </button>
            </fieldset>
            <fieldset>
              <legend>Цена, BYN</legend>
              <input name="price_min" type="number" min={0} step={1} inputMode="numeric" placeholder="от" defaultValue={filters.price_min} aria-label="Цена от" />
              <input name="price_max" type="number" min={0} step={1} inputMode="numeric" placeholder="до" defaultValue={filters.price_max} aria-label="Цена до" />
            </fieldset>
            {active > 0 && (
              <button type="button" className="btn" onClick={() => setParams(view === "businesses" ? { view } : {})}>
                Сбросить фильтры
              </button>
            )}
          </details>
        </form>
        {geoError && <p className="err">{geoError}</p>}
        <div className="catalog-chips">
          <Chips label="Рейтинг" options={RATINGS} value={params.get("rating_min") ?? ""} onChange={(value) => update({ rating_min: value })} />
          <Chips label="Показывать" options={VIEWS} value={view} onChange={(value) => update({ view: value === "services" ? null : value })} />
        </div>
        {categories.data && (
          <Chips
            label="Категория"
            options={[["", "Все"], ...categories.data.map((category): [string, string] => [category.slug, category.name])]}
            value={filters.category ?? ""}
            onChange={(value) => update({ category: value })}
          />
        )}
      </header>
      {view === "services" ? <Services filters={filters} near={near} /> : <Businesses filters={filters} />}
    </main>
  );
}

const results = (count: number | undefined, near: boolean) => (count === undefined ? null : <p className="hint">{count === 0 ? "Ничего не найдено. Измените запрос или фильтры." : `Найдено: ${count}${near ? " · сначала ближайшие" : ""}`}</p>);

function Services({ filters, near }: { filters: MarketSearchParams; near: boolean }) {
  const search = useInfiniteQuery({
    queryKey: ["market", "services", filters],
    queryFn: ({ pageParam }) => searchServices({ ...filters, page: pageParam, limit: 12 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
  });
  const items = search.data?.pages.flatMap((page) => page.items) ?? [];
  const servicePhotos = photosForServices(items);

  return (
    <>
      {search.isError && <p className="err">{search.error.message}</p>}
      {search.isPending && <p className="hint">Ищем…</p>}
      {results(search.data?.pages[0].total, near)}
      <ul className="catalog-grid">
        {items.map((item) => (
          <li key={item.id}>
            <ServiceTile item={item} photo={servicePhotos.get(item.id) ?? null} />
          </li>
        ))}
      </ul>
      {search.hasNextPage && (
        <div className="actions center">
          <button className="btn" disabled={search.isFetchingNextPage} onClick={() => search.fetchNextPage()}>
            Показать ещё
          </button>
        </div>
      )}
    </>
  );
}

function Businesses({ filters }: { filters: MarketSearchParams }) {
  const search = useInfiniteQuery({
    queryKey: ["market", "search", filters],
    queryFn: ({ pageParam }) => searchBusinesses({ ...filters, page: pageParam, limit: 12 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
  });
  const items = search.data?.pages.flatMap((page) => page.items) ?? [];
  const first = search.data?.pages[0];

  return (
    <>
      {search.isError && <p className="err">{search.error.message}</p>}
      {search.isPending && <p className="hint">Ищем…</p>}
      {first && filters.date && !first.date_filter_applied && <p className="notice">Фильтр по дате временно недоступен — показываем все бизнесы.</p>}
      {results(first?.total, filters.lat !== undefined)}
      <ul className="catalog-grid">
        {items.map((item) => (
          <li key={item.id}>
            <BusinessTile item={item} />
          </li>
        ))}
      </ul>
      {search.hasNextPage && (
        <div className="actions center">
          <button className="btn" disabled={search.isFetchingNextPage} onClick={() => search.fetchNextPage()}>
            Показать ещё
          </button>
        </div>
      )}
    </>
  );
}

/** «м. Октябрьская · ост. Немига · Центральный» — whatever is known about where the business is. */
const placeLine = (b: MarketBusiness) => [b.metro && `м. ${b.metro}`, b.stops?.[0] && `ост. ${b.stops[0]}`, b.district].filter(Boolean).join(" · ");
const km = (b: MarketBusiness) => (b.distance_km != null ? <span className="badge">{b.distance_km.toLocaleString("ru-RU")} км</span> : null);

function ServiceTile({ item, photo }: { item: MarketService; photo: CatalogPhoto | null }) {
  const { business } = item;
  return (
    <Link className="tile service" to={`/b/${business.slug}?src=catalog`}>
      {photo && (
        <span className="svc-cover">
          <img src={photo.src} alt="" loading="lazy" decoding="async" />
        </span>
      )}
      <span className="svc-content">
        <span className="svc-head">
          <b>{money(item.price)}</b>
          <small>{item.duration_min} мин</small>
          {km(business)}
        </span>
        <strong>{item.title}</strong>
        <span className="svc-biz">{business.name}</span>
        <Rating rating={business.rating} count={business.reviews_count} />
        <small>{placeLine(business) || business.address}</small>
      </span>
    </Link>
  );
}

function BusinessTile({ item }: { item: MarketBusiness }) {
  const photo = photoForBusiness(item);
  const cover = item.cover_url || photo?.src;
  return (
    <Link className="tile" to={`/b/${item.slug}?src=catalog`}>
      <span className="tile-cover">
        {cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : <b aria-hidden="true">{item.name.slice(0, 1)}</b>}
        {item.is_promoted && <em>Реклама</em>}
      </span>
      <span className="tile-body">
        <strong>{item.name}</strong>
        <Rating rating={item.rating} count={item.reviews_count} />
        <small>{item.categories.map((category) => category.name).join(" · ")}</small>
        <small>{[placeLine(item), [item.city?.name, item.address].filter(Boolean).join(", ")].filter(Boolean).join(" — ")}</small>
        <span className="tile-foot">
          {item.min_price && <span>от {money(item.min_price)}</span>}
          {km(item)}
          {item.nearest_slot && (
            <span className="badge ok">
              {dayOf(item.nearest_slot)} {timeOf(item.nearest_slot)}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}