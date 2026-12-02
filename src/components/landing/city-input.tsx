"use client";
import { useState } from "react";
import { suggestLandingCities, type LandingCity } from "./catalog";
import { loadCities } from "./search";

/** City field with suggestions from the IBGE list, loaded on first focus. */
export function CityInput({ defaultValue = "", className, required }: { defaultValue?: string; className?: string; required?: boolean }) {
  const [value, setValue] = useState(defaultValue), [cities, setCities] = useState<LandingCity[]>([]);
  return <>
    <input name="local" value={value} className={className} required={required} list="feed-cities" placeholder="Em qual cidade será o evento?" autoComplete="off" maxLength={110}
      onFocus={() => { if (!cities.length) loadCities().then(setCities).catch(() => { /* Typing still works without suggestions. */ }); }}
      onChange={event => setValue(event.target.value)}/>
    <datalist id="feed-cities">{suggestLandingCities(value, cities).map(([city, state]) => <option key={`${city}-${state}`} value={`${city} - ${state}`}/>)}</datalist>
  </>;
}
