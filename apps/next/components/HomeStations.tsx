'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StationApiRepository } from '@radio-app/app'
import { PopularStations } from '@/components/PopularStations'

const LOCAL_STATIONS_LIMIT = 10
const stationRepo = new StationApiRepository()

/**
 * País del visitante a partir del idioma del navegador (es-PE -> PE, de-AT -> AT).
 * Antes se leía cf-ipcountry en el servidor, lo que obligaba a renderizar la home en cada
 * visita. Así la home es estática (ISR) y la fila local se pide desde el navegador a una API
 * cacheada en el CDN.
 */
function countryFromBrowser(): string | undefined {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const lang of langs) {
    const region = lang?.split('-')[1]
    if (region && /^[A-Za-z]{2}$/.test(region)) return region.toUpperCase()
  }
  return undefined
}

interface HomeStationsProps {
  /** Ranking global, renderizado en el servidor (cacheado). */
  initialStations: any[]
}

/** Populares en el país del visitante (si se conoce) y luego el ranking global sin repetirlas. */
export function HomeStations({ initialStations }: HomeStationsProps) {
  const [country, setCountry] = useState<string>()
  useEffect(() => setCountry(countryFromBrowser()), [])

  const { data: localStations = [] } = useQuery({
    queryKey: ['popular-stations', country ?? 'none', LOCAL_STATIONS_LIMIT],
    queryFn: () => stationRepo.getPopular(LOCAL_STATIONS_LIMIT, country),
    enabled: !!country,
    staleTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  })
  const localIds = localStations.map((station: any) => station.id)

  return (
    <>
      {country && localStations.length > 0 && (
        <div className="mb-12">
          <PopularStations
            initialStations={localStations}
            country={country}
            limit={LOCAL_STATIONS_LIMIT}
          />
        </div>
      )}
      <PopularStations initialStations={initialStations} excludeIds={localIds} />
    </>
  )
}
