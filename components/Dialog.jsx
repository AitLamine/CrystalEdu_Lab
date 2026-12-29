'use client'

import { useEffect, useRef } from 'react'

// Native <dialog>: the browser moves the focus inside, keeps it there, closes on
// Escape and gives the focus back to the button that opened it.
export default function Dialog({ open, onClose, title, closeLabel, wide = false, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`app-dialog${wide ? ' wide' : ''}`}
      aria-label={title}
      onClose={onClose}
      onClick={e => { if (e.target === ref.current) ref.current.close() }}
    >
      {open && (
        <div className="dialog-body">
          <div className="fm-header">
            <h2 className="fm-title">{title}</h2>
            <button className="fm-close" onClick={() => ref.current.close()} aria-label={closeLabel} title={closeLabel}>✕</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
