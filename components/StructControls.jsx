'use client'
import Link from 'next/link';
import { STRUCTS, CUBIC_STRUCT_KEYS, HEX_PRISM_KEYS } from '@/lib/structs';
import { STRUCT_NAME_KEY } from '@/lib/translations';
import { structPath } from '@/lib/structPages';
import CellRepeatControl from './CellRepeatControl';

export default function StructControls({
  t, lang, structKey, hexPrism, onHexPrism, cellSize, cellSizeMode, showBonds, renderMode,
  onStructChange, onCellSize, onCellSizeModeChange, onCellAxisChange, onBonds, onRenderMode,
  structInfo,
}) {
  const infoRows = structInfo?.rows || [];
  const legendEntries = structInfo?.legend || [];
  const canPrism = HEX_PRISM_KEYS.includes(structKey);
  const showsPrism = canPrism && hexPrism;

  const formatColor = (c) => {
    if (!c && c !== 0) return '#000';
    if (typeof c === 'number') return `#${c.toString(16).padStart(6,'0')}`;
    if (typeof c === 'string') return c;
    return '#000';
  };
  // Keep concise tree and include any newly added structures automatically
  const groups = {
    groupCubic: ['sc', 'bcc', 'fcc'],
    groupTetra: ['tet_p', 'tet_i'],
    groupOrtho: ['ort_p', 'ort_i', 'ort_f', 'ort_c'],
    groupHexa: ['hex_p', 'hcp'],
    groupTrig: ['rho_r'],
    groupMono: ['mon_p', 'mon_c'],
    groupTricl: ['tri_p'],
    groupIonic: ['cscl', 'nacl', 'zns', 'caf2', 'diamond'],
  };

  const remainingKeys = Object.keys(STRUCTS).filter(key => !Object.values(groups).flat().includes(key));
  return (
    <div id="ctrl-struct" className="controls active">
      <p className="tab-tip">{t(showsPrism ? 'tipPrism' : 'tipStruct')}</p>
      <label className="ctrl-label" htmlFor="sel-struct">{t('labelStructure')}</label>
      <select id="sel-struct" value={structKey} onChange={e => onStructChange(e.target.value)}>
        {Object.entries(groups).map(([groupKey, keys]) => (
          <optgroup key={groupKey} label={t(groupKey)}>
            {keys.map(key => (
              <option key={key} value={key}>{t(STRUCT_NAME_KEY[key]) || STRUCTS[key]?.name || key}</option>
            ))}
          </optgroup>
        ))}
        {remainingKeys.length > 0 && (
          <optgroup label={t('groupOther') || 'Other'}>
            {remainingKeys.map(key => (
              <option key={key} value={key}>{t(STRUCT_NAME_KEY[key]) || STRUCTS[key]?.name || key}</option>
            ))}
          </optgroup>
        )}
      </select>

      {canPrism && (
        <>
          <span className="ctrl-label">{t('labelHexCell')}</span>
          <div className="mode-toggle">
            <button className={`mode-btn${!hexPrism?' active':''}`} aria-pressed={!hexPrism} onClick={() => onHexPrism(false)}>{t('hexOneCell')}</button>
            <button className={`mode-btn${hexPrism?' active':''}`} aria-pressed={hexPrism} onClick={() => onHexPrism(true)}>{t('hexPrism')}</button>
          </div>
        </>
      )}

      {!showsPrism && (
        <CellRepeatControl
          t={t}
          label={t('labelSupercell')}
          cellSize={cellSize}
          cellSizeMode={cellSizeMode}
          onPreset={onCellSize}
          onModeChange={onCellSizeModeChange}
          onAxisChange={onCellAxisChange}
        />
      )}

      {CUBIC_STRUCT_KEYS.includes(structKey) && (
        <>
          <span className="ctrl-label">{t('labelBonds')}</span>
          <div className="mode-toggle">
            <button className={`mode-btn${showBonds?' active':''}`} aria-pressed={showBonds} onClick={() => onBonds(true)}>{t('bondsOn')}</button>
            <button className={`mode-btn${!showBonds?' active':''}`} aria-pressed={!showBonds} onClick={() => onBonds(false)}>{t('bondsOff')}</button>
          </div>
        </>
      )}

      <span className="ctrl-label">{t('labelRenderMode')}</span>
      <div className="mode-toggle">
        <button className={`mode-btn${renderMode==='bs'?' active':''}`} aria-pressed={renderMode==='bs'} onClick={() => onRenderMode('bs')}>{t('modeBallStick')}</button>
        <button className={`mode-btn${renderMode==='cpk'?' active':''}`} aria-pressed={renderMode==='cpk'} onClick={() => onRenderMode('cpk')}>{t('modeCPK')}</button>
      </div>

      {infoRows.length > 0 && (
        <div className="info-card">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {infoRows.map(([label, value]) => (
                <tr key={label}>
                  <th scope="row" style={{ padding: '3px 4px', fontWeight: 600, width: '40%', textAlign: 'left', verticalAlign: 'top' }}>{label}</th>
                  <td style={{ padding: '3px 4px' }}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {structInfo.notes.map(n => <p key={n} className="info-note">{n}</p>)}
          <p className="info-note"><Link className="text-link" href={structPath(structKey, lang)} prefetch={false}>{t('linkDataSheet')}</Link></p>
        </div>
      )}
      {legendEntries.length > 0 && (
        <div className="legend" style={{ marginTop: 8 }}>
          {legendEntries.map(([label, color]) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', marginBottom: 3 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: formatColor(color), display: 'inline-block', marginRight: 6, border: '1px solid var(--border)' }} />
              <span style={{ fontSize: '0.8rem' }}>{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
