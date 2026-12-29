'use client'

import { useState } from 'react'

// Number input that keeps what is being typed ("-", "0.") as text, and passes
// only valid values to the app, rounded and limited to min..max.
export default function NumberField({ value, onCommit, min, max, integer = true, step, ...rest }) {
  const [text, setText] = useState(String(value))
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    if (text.trim() === '' || Number(text) !== value) setText(String(value))
  }

  const change = (raw) => {
    setText(raw)
    if (raw.trim() === '' || !Number.isFinite(Number(raw))) return
    const n = integer ? Math.round(Number(raw)) : Number(raw)
    onCommit(Math.max(min, Math.min(max, n)) + 0)
  }

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step ?? 1}
      value={text}
      onChange={e => change(e.target.value)}
      onBlur={() => setText(String(value))}
      {...rest}
    />
  )
}
