'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CHAD_CITY_NAMES, knownCity } from '@/lib/cities'

const OTHER = 'other'

/** Choose a city of Chad, or type another one. Outside Chad, the city is always typed. */
export function CityField({
  id,
  value,
  onChange,
  country = 'TD',
  required,
  invalid,
  big,
}: {
  id: string
  value: string
  onChange: (city: string) => void
  country?: string
  required?: boolean
  invalid?: boolean
  /** As tall as the fields of a step by step form. */
  big?: boolean
}) {
  const listed = knownCity(value)
  const [typing, setTyping] = useState(false)
  const other = typing || (value.trim() !== '' && !listed)

  if (country !== 'TD') {
    return <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} required={required} />
  }

  return (
    <div className="space-y-2">
      <Select
        value={other ? OTHER : (listed ?? '')}
        onValueChange={(next) => {
          setTyping(next === OTHER)
          onChange(next === OTHER ? '' : next)
        }}
      >
        <SelectTrigger
          id={id}
          aria-invalid={invalid && !other}
          className={big ? 'w-full px-4 text-base data-[size=default]:h-12' : 'w-full'}
        >
          <SelectValue placeholder="Choisir une ville" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {CHAD_CITY_NAMES.map((city) => (
            <SelectItem key={city} value={city}>
              {city}
            </SelectItem>
          ))}
          <SelectItem value={OTHER}>Autre ville</SelectItem>
        </SelectContent>
      </Select>
      {other && (
        <Input
          id={`${id}-other`}
          aria-label="Nom de la ville"
          placeholder="Nom de la ville"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          aria-invalid={invalid}
          className={big ? 'h-12 px-4 text-base md:text-base' : undefined}
        />
      )}
    </div>
  )
}
