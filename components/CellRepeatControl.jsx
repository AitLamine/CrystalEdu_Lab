'use client'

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
                <input
                  type="number"
                  min="1"
                  max={maxReps}
                  value={cellSize[axis]}
                  onChange={e => onAxisChange(axis, e.target.value)}
                  style={{width:'100%', padding:'4px', border:'1px solid var(--border)', borderRadius:'4px', fontSize:'12px'}}
                />
              </div>
            ))}
          </div>
          <button
            onClick={() => onModeChange('preset')}
            style={{width:'100%', padding:'4px', fontSize:'10px', color:'var(--dim)', background:'transparent', border:'none', cursor:'pointer', textDecoration:'underline'}}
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
                onClick={() => onPreset(n)}
              >
                {n}×{n}×{n}
              </button>
            ))}
          </div>
          <button
            onClick={() => onModeChange('custom')}
            style={{width:'100%', padding:'4px', fontSize:'10px', color:'var(--dim)', background:'transparent', border:'none', cursor:'pointer', textDecoration:'underline'}}
          >
            {t('btnCustomCells')}
          </button>
        </div>
      )}
    </>
  )
}
