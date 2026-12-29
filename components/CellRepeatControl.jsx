'use client'

import NumberField from './NumberField'

// Shared control for picking supercell repeat counts along the three
// lattice axes. Defaults to the identical NxNxN presets (matching prior
// behavior); "Custom" reveals three independent a/b/c number inputs so
// asymmetric supercells (e.g. 3x1x1) can be built too — mirrors the
// preset/custom pattern already used for the angle selector in
// SymmetryControls.jsx.
export default function CellRepeatControl({
  t, label, cellSize, cellSizeMode,
  onPreset, onModeChange, onAxisChange,
  presets = [1, 2, 3], maxReps = 5, // keep in sync with MAX_CELL_REPS in AppShell.jsx
}) {
  return (
    <>
      <span className="ctrl-label">{label}</span>
      {cellSizeMode === 'custom' ? (
        <div style={{marginBottom:8}}>
          <div style={{display:'flex', gap:4, marginBottom:6}}>
            {['x','y','z'].map((axis, i) => (
              <div key={axis} style={{flex:1, display:'flex', alignItems:'center', gap:4}}>
                <span style={{fontSize:'11px', color:'var(--dim)'}}>{['a','b','c'][i]}</span>
                <NumberField
                  className="small-input"
                  aria-label={`${label} ${['a','b','c'][i]}`}
                  min={1}
                  max={maxReps}
                  value={cellSize[axis]}
                  onCommit={n => onAxisChange(axis, n)}
                />
              </div>
            ))}
          </div>
          <button
            onClick={() => onModeChange('preset')}
            className="link-btn"
          >
            {t('btnUseCellPreset')}
          </button>
        </div>
      ) : (
        <div style={{marginBottom:8}}>
          <div className="mode-toggle">
            {presets.map(n => (
              <button
                key={n}
                className={`mode-btn${cellSize.x===n && cellSize.y===n && cellSize.z===n ? ' active' : ''}`}
                aria-pressed={cellSize.x===n && cellSize.y===n && cellSize.z===n}
                onClick={() => onPreset(n)}
              >
                {n}×{n}×{n}
              </button>
            ))}
          </div>
          <button
            onClick={() => onModeChange('custom')}
            className="link-btn"
          >
            {t('btnCustomCells')}
          </button>
        </div>
      )}
    </>
  )
}
