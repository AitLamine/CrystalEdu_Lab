'use client'

import Dialog from './Dialog'
import { CITATION } from '@/lib/site'

export default function HelpDialog({ open, onClose, t }) {
  const list = keys => <ul>{keys.map(k => <li key={k}>{t(k)}</li>)}</ul>
  return (
    <Dialog open={open} onClose={onClose} title={t('helpTitle')} closeLabel={t('btnClose')} wide>
      <div className="help-text">
        <h3>{t('helpHowTitle')}</h3>
        {list(['helpHow1', 'helpHow2', 'helpHow3', 'helpHow4', 'helpHow5'])}
        <h3>{t('helpConvTitle')}</h3>
        {list(['helpConv1', 'helpConv2'])}
        <h3>{t('helpSourcesTitle')}</h3>
        {list(['helpSource1', 'helpSource2'])}
        <h3>{t('helpCiteTitle')}</h3>
        <p className="help-cite">{CITATION}</p>
      </div>
    </Dialog>
  )
}
