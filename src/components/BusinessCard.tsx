import { useState } from "react";
import type { PublicOrg } from "../api";
import { Aura } from "./Aura";
import { Rating } from "./Stars";

/** The top of `/b/:slug`: photos, name, rating, categories and contacts of the business. */
export function BusinessCard({ org }: { org: PublicOrg }) {
  const [photo, setPhoto] = useState(0);
  const photos = org.photos;
  const categories = org.categories; // the backend puts the primary one first
  const place = [org.city?.name, org.address].filter(Boolean).join(", ");

  return (
    <header className="biz">
      {photos.length > 0 ? (
        <div className="biz-photos">
          <img className="biz-cover" src={photos[photo].url} alt={`${org.name}, фото ${photo + 1}`} width={photos[photo].width} height={photos[photo].height} />
          {photos.length > 1 && (
            <ul className="biz-thumbs">
              {photos.map((item, i) => (
                <li key={item.id}>
                  <button type="button" aria-label={`Фото ${i + 1}`} aria-current={i === photo} onClick={() => setPhoto(i)}>
                    <img src={item.url} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="biz-photos">
          <Aura />
        </div>
      )}
      <div className="biz-info">
        <h1>{org.name}</h1>
        <Rating rating={org.rating} count={org.reviews_count} />
        {categories.length > 0 && (
          <ul className="biz-cats">
            {categories.map((category) => (
              <li key={category.id} className={category.is_primary ? "primary" : undefined}>
                {category.name}
              </li>
            ))}
          </ul>
        )}
        {org.description && <p className="biz-about">{org.description}</p>}
        <ul className="biz-contacts">
          {place && <li>{place}</li>}
          {org.phone && (
            <li>
              <a href={`tel:${org.phone}`}>{org.phone}</a>
            </li>
          )}
        </ul>
      </div>
    </header>
  );
}