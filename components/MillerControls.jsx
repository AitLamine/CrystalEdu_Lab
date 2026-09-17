'use client'

import { Fragment } from 'react'
import OverbarNumber from './OverbarNumber'
import CellRepeatControl from './CellRepeatControl'

const DIR_PRESETS = [
  {uvw:[1,0,0]},{uvw:[0,1,0]},{uvw:[0,0,1]},{uvw:[1,1,0]},
  {uvw:[1,0,1]},{uvw:[0,1,1]},{uvw:[1,1,1]},{uvw:[-1,1,0]},
  {uvw:[2,1,0]},{uvw:[1,2,1]}
]
const PLANE_PRESETS = [
  {hkl:[1,0,0]},{hkl:[0,1,0]},{hkl:[0,0,1]},{hkl:[1,1,0]},
  {hkl:[1,0,1]},{hkl:[0,1,1]},{hkl:[1,1,1]},{hkl:[1,1,2]},
  {hkl:[2,1,0]},{hkl:[-1,1,0]}
]

function IdxList({ values }) {
  return values.map((n, i) => (
    <Fragment key={i}>{i > 0 && ' '}<OverbarNumber n={n} /></Fragment>
  ))
}

export default function MillerControls({
  t, millerSub, millerCells, cellSizeMode, millerOrigin, originMode,
  millerU, millerV, millerW,
  millerH, millerK, millerL,
  onSubTab, onCells, onCellSizeModeChange, onCellAxisChange, onOrigin,
  onOriginModeChange, onOriginAxisChange,
  onUVW, onHKL,
  infoDir, noteDir, infoPlane, notePlane,
}) {
  return (
    <div id="ctrl-miller" className="controls active">
      <div className="sub-tabs">
        <button className={`sub-tab${millerSub==='dir'?' active':''}`} onClick={() => onSubTab('dir')}>{t('millerDirTab')}</button>
        <button className={`sub-tab${millerSub==='plane'?' active':''}`} onClick={() => onSubTab('plane')}>{t('millerPlaneTab')}</button>
      </div>

      <CellRepeatControl
        t={t}
        label={t('labelCellRep')}
        cellSize={millerCells}
        cellSizeMode={cellSizeMode}
        onPreset={onCells}
        onModeChange={onCellSizeModeChange}
        onAxisChange={onCellAxisChange}
      />

      <span className="ctrl-label">{t('labelOriginCorner')}</span>
      {originMode === 'custom' ? (
        <div style={{marginBottom:8}}>
          <div style={{display:'flex', gap:4, marginBottom:6}}>
            {['a','b','c'].map((lbl, i) => (
              <div key={lbl} style={{flex:1, display:'flex', alignItems:'center', gap:4}}>
                <span style={{fontSize:'11px', color:'var(--dim)'}}>{lbl}</span>
                <input
                  type="number"
                  step="0.01"
                  value={millerOrigin[i]}
                  onChange={e => onOriginAxisChange(i, e.target.value)}
                  style={{width:'100%', padding:'4px', border:'1px solid var(--border)', borderRadius:'4px', fontSize:'12px'}}
                />
              </div>
            ))}
          </div>
          <button
            onClick={() => onOriginModeChange('preset')}
            style={{width:'100%', padding:'4px', fontSize:'10px', color:'var(--dim)', background:'transparent', border:'none', cursor:'pointer', textDecoration:'underline'}}
          >
            {t('btnUseOriginPreset')}
          </button>
        </div>
      ) : (
        <div style={{marginBottom:8}}>
          <select value={millerOrigin.join(',')} onChange={e => onOrigin(e.target.value)} style={{ marginBottom: 4, width:'100%' }}>
            <option value="0,0,0">{t('origin000')}</option>
            <option value="1,0,0">[1 0 0]</option>
            <option value="0,1,0">[0 1 0]</option>
            <option value="0,0,1">[0 0 1]</option>
            <option value="1,1,0">[1 1 0]</option>
            <option value="1,0,1">[1 0 1]</option>
            <option value="0,1,1">[0 1 1]</option>
            <option value="1,1,1">[1 1 1]</option>
          </select>
          <button
            onClick={() => onOriginModeChange('custom')}
            style={{width:'100%', padding:'4px', fontSize:'10px', color:'var(--dim)', background:'transparent', border:'none', cursor:'pointer', textDecoration:'underline'}}
          >
            {t('btnCustomOrigin')}
          </button>
        </div>
      )}

      {millerSub === 'dir' && (
        <div>
          <span className="ctrl-label">{t('labelDirIdx')}</span>
          <div className="idx-row">
            <label className="idx-label">u</label>
            <input className="idx-input" type="number" value={millerU} min="-4" max="4"
              onChange={e => onUVW('u', e.target.value)} />
            <label className="idx-label">v</label>
            <input className="idx-input" type="number" value={millerV} min="-4" max="4"
              onChange={e => onUVW('v', e.target.value)} />
            <label className="idx-label">w</label>
            <input className="idx-input" type="number" value={millerW} min="-4" max="4"
              onChange={e => onUVW('w', e.target.value)} />
          </div>
          <div className="presets">
            {DIR_PRESETS.map((p, i) => (
              <div key={i} className={`chip${millerU==p.uvw[0]&&millerV==p.uvw[1]&&millerW==p.uvw[2]?' sel':''}`}
                onClick={() => onUVW('preset', p.uvw)}>
                [<IdxList values={p.uvw} />]
              </div>
            ))}
          </div>
          {infoDir && <div className="miller-display" dangerouslySetInnerHTML={{ __html: infoDir }} />}
          {noteDir && <div className="miller-note">{noteDir}</div>}
        </div>
      )}

      {millerSub === 'plane' && (
        <div>
          <span className="ctrl-label">{t('labelPlaneIdx')}</span>
          <div className="idx-row">
            <label className="idx-label">h</label>
            <input className="idx-input" type="number" value={millerH} min="-4" max="4"
              onChange={e => onHKL('h', e.target.value)} />
            <label className="idx-label">k</label>
            <input className="idx-input" type="number" value={millerK} min="-4" max="4"
              onChange={e => onHKL('k', e.target.value)} />
            <label className="idx-label">l</label>
            <input className="idx-input" type="number" value={millerL} min="-4" max="4"
              onChange={e => onHKL('l', e.target.value)} />
          </div>
          <div className="presets">
            {PLANE_PRESETS.map((p, i) => (
              <div key={i} className={`chip${millerH==p.hkl[0]&&millerK==p.hkl[1]&&millerL==p.hkl[2]?' sel':''}`}
                onClick={() => onHKL('preset', p.hkl)}>
                (<IdxList values={p.hkl} />)
              </div>
            ))}
          </div>
          {infoPlane && <div className="miller-display" dangerouslySetInnerHTML={{ __html: infoPlane }} />}
          {notePlane && <div className="miller-note">{notePlane}</div>}
        </div>
      )}
    </div>
  )
}
