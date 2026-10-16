import { useEffect, useState } from 'react'
import {
  geocodeAddressLine,
  yandexMapsSearchUrl,
  yandexMapsWidgetUrl,
  type GeoPoint,
} from '@/features/settings/addressForm.ts'

export function OrgAddressText({ addressLine, point }: { addressLine: string; point?: GeoPoint | null }) {
  return (
    <a
      className="service-card__address"
      href={yandexMapsSearchUrl(addressLine, point)}
      target="_blank"
      rel="noreferrer"
    >
      {addressLine}
    </a>
  )
}

type OrgAddressMapProps = {
  addressLine: string
  organizationName: string
  point?: GeoPoint | null
}

function MapFrame({ widgetUrl, title }: { widgetUrl: string; title: string }) {
  return (
    <div className="service-card__map-frame">
      <iframe
        key={widgetUrl}
        className="service-card__map"
        title={title}
        src={widgetUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  )
}

export function OrgAddressMap({ addressLine, organizationName, point = null }: OrgAddressMapProps) {
  const mapsUrl = yandexMapsSearchUrl(addressLine, point)
  const widgetUrl = yandexMapsWidgetUrl(addressLine, point)
  return (
    <div className="service-card__map-block">
      <MapFrame widgetUrl={widgetUrl} title={`Карта: ${organizationName}`} />
      <a className="service-card__map-open text-link" href={mapsUrl} target="_blank" rel="noreferrer">
        Открыть в Яндекс Картах
      </a>
    </div>
  )
}

/** Resolve coordinates once per address for the pin and the open link. */
export function useOrgGeoPoint(addressLine: string | null, countryCode?: string | null): GeoPoint | null {
  const [point, setPoint] = useState<GeoPoint | null>(null)

  useEffect(() => {
    if (!addressLine) {
      setPoint(null)
      return
    }
    const controller = new AbortController()
    setPoint(null)
    void geocodeAddressLine(addressLine, controller.signal, countryCode).then((next) => {
      if (!controller.signal.aborted) setPoint(next)
    })
    return () => controller.abort()
  }, [addressLine, countryCode])

  return point
}
