'use client'

import { Fragment } from 'react'
import OverbarNumber from './OverbarNumber'
import CellRepeatControl from './CellRepeatControl'
import NumberField from './NumberField'
import { DIR_PRESETS, PLANE_PRESETS, INDEX_LIMIT, MILLER_LATTICES } from '@/lib/miller'
import { STRUCT_NAME_KEY } from '@/lib/translations'

const CORNERS = ['0,0,0','1,0,0','0,1,0','0,0,1','1,1,0','1,0,1','0,1,1','1,1,1']

function IdxList({ values }) {
  return values.map((n, i) => (
    <Fragment key={i}>{i > 0 && ' '}<OverbarNumber n={n} /></Fragment>
  ))
}

function Bracketed({ open, close, idx, after }) {
  return <><span style={{ whiteSpace: 'nowrap' }}>{open}<IdxList values={idx} />{close}</span>{after}</>
}

// The {idx} token of a note is replaced by indices with a real overbar.
function Note({ text, idx }) {
  if (!idx) return text
  const [before, after] = text.split('{idx}')
  return <>{before}<IdxList values={idx} />{after}</>
}

// Three index fields and the ready-made choices, for [uvw] and for (hkl).
function IndexPicker({ label, names, values, presets, open, close, onChange }) {
  return (
    <div>
      <span className="ctrl-label" style={{ textTransform: 'none' }}>{label}</span>
      <div className="idx-row">
        {names.map((name, i) => (
          <Fragment key={name}>
            <label className="idx-label" htmlFor={`idx-${name}`}>{name}</label>
            <NumberField
              id={`idx-${name}`}
              className="idx-input"
              min={-INDEX_LIMIT}
              max={INDEX_LIMIT}
              value={values[i]}
              onCommit={n => onChange(values.map((v, j) => (j === i ? n : v)))}
            />
          </Fragment>
        ))}
      </div>
      <div className="presets">
        {presets.map(p => {
          const selected = p.every((n, i) => n === values[i])
          return (
            <button key={p.join()} className={`chip${selected ? ' sel' : ''}`} aria-pressed={selected} onClick={() => onChange(p)}>
              <Bracketed open={open} close={close} idx={p} />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function MillerControls({
  t, lattice, onLattice, millerSub, onSubTab,
  cellSize, cellSizeMode, onCells, onCellSizeModeChange, onCellAxisChange,
  millerOrigin, originMode, onOrigin, onOriginModeChange, onOriginAxisChange,
  direction, onDirection, plane, onPlane, family, onFamily, info,
}) {
  return (
    <div id="ctrl-miller" className="controls active">
      <p className="tab-tip">{t('tipMiller')}</p>
      <div className="sub-tabs">
        <button className={`sub-tab${millerSub==='dir'?' active':''}`} aria-pressed={millerSub==='dir'} onClick={() => onSubTab('dir')}>{t('millerDirTab')}</button>
        <button className={`sub-tab${millerSub==='plane'?' active':''}`} aria-pressed={millerSub==='plane'} onClick={() => onSubTab('plane')}>{t('millerPlaneTab')}</button>
      </div>

      {millerSub === 'dir' ? (
        <IndexPicker label={t('labelDirIdx')} names={['u','v','w']} values={direction} presets={DIR_PRESETS} open="[" close="]" onChange={onDirection} />
      ) : (
        <>
          <IndexPicker label={t('labelPlaneIdx')} names={['h','k','l']} values={plane} presets={PLANE_PRESETS} open="(" close=")" onChange={onPlane} />
          <span className="ctrl-label">{t('labelPlanesShown')}</span>
          <div className="mode-toggle">
            <button className={`mode-btn${!family?' active':''}`} aria-pressed={!family} onClick={() => onFamily(false)}>{t('planeOne')}</button>
            <button className={`mode-btn${family?' active':''}`} aria-pressed={family} onClick={() => onFamily(true)}>{t('planeFamily')}</button>
          </div>
        </>
      )}

      <div className="miller-display" role="status">
        {info.title && <div className="title"><Bracketed {...info.title} /></div>}
        {info.rows?.map(([label, value]) => (
          <div key={label} className="miller-row">
            <span>{label}</span>
            <span className="val">{typeof value === 'string' ? value : <Bracketed {...value} />}</span>
          </div>
        ))}
        {info.notes.map(note => <p key={note.text} className="miller-note"><Note {...note} /></p>)}
      </div>

      <label className="ctrl-label" htmlFor="sel-lattice">{t('labelLattice')}</label>
      <select id="sel-lattice" value={lattice} onChange={e => onLattice(e.target.value)}>
        {Object.entries(MILLER_LATTICES).map(([group, keys]) => (
          <optgroup key={group} label={t(group).replace(/ \(\d\)/, '')}>
            {keys.map(key => <option key={key} value={key}>{t(STRUCT_NAME_KEY[key])}</option>)}
          </optgroup>
        ))}
      </select>

      <CellRepeatControl
        t={t}
        label={t('labelCellRep')}
        cellSize={cellSize}
        cellSizeMode={cellSizeMode}
        onPreset={onCells}
        onModeChange={onCellSizeModeChange}
        onAxisChange={onCellAxisChange}
      />

      <span className="ctrl-label" id="lbl-origin">{t('labelOriginCorner')}</span>
      {originMode === 'custom' ? (
        <div style={{marginBottom:8}}>
          <div style={{display:'flex', gap:4, marginBottom:6}}>
            {['a','b','c'].map((lbl, i) => (
              <div key={lbl} style={{flex:1, display:'flex', alignItems:'center', gap:4}}>
                <span style={{fontSize:'12px', color:'var(--dim)'}}>{lbl}</span>
                <NumberField
                  className="small-input"
                  aria-label={`${t('labelOriginCorner')} ${lbl}`}
                  integer={false}
                  step={0.01}
                  min={-5}
                  max={5}
                  value={millerOrigin[i]}
                  onCommit={n => onOriginAxisChange(i, n)}
                />
              </div>
            ))}
          </div>
          <button className="link-btn" onClick={() => onOriginModeChange('preset')}>{t('btnUseOriginPreset')}</button>
        </div>
      ) : (
        <div style={{marginBottom:8}}>
          <select aria-labelledby="lbl-origin" value={millerOrigin.join(',')} onChange={e => onOrigin(e.target.value)}>
            {CORNERS.map((c, i) => <option key={c} value={c}>{i === 0 ? t('origin000') : `[${c.replaceAll(',', ' ')}]`}</option>)}
          </select>
          <button className="link-btn" onClick={() => onOriginModeChange('custom')}>{t('btnCustomOrigin')}</button>
        </div>
      )}
    </div>
  )
}
