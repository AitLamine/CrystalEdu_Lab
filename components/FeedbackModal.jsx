'use client'
import { useState } from 'react'
import Dialog from './Dialog'

const FORMSPREE = 'https://formspree.io/f/xzdjdnyb'

export default function FeedbackModal({ open, onClose, t }) {
  const [name, setName]             = useState('')
  const [email, setEmail]           = useState('')
  const [message, setMessage]       = useState('')
  const [rating, setRating]         = useState(0)
  const [error, setError]           = useState('')
  const [success, setSuccess]       = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit() {
    if (submitting) return
    if (!message.trim()) { setError(t('fbErrEmpty')); return }
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(FORMSPREE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: name || '(anonymous)',
          // Formspree validates a present "email" field as an actual email address
          // and rejects the whole submission with a 422 otherwise — omit the key
          // entirely (rather than a placeholder string) when none was given.
          email: email || undefined,
          rating: rating ? `${rating}/5` : '(not rated)',
          message,
        }),
      })
      if (!res.ok) { setError(t('fbErrServer')); return }
      setSuccess(true)
      setName(''); setEmail(''); setMessage(''); setRating(0)
    } catch {
      setError(t('fbErrNetwork'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleClose() {
    setError('')
    setSuccess(false)
    onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} title={t('fbTitle')} closeLabel={t('btnClose')}>
        <p className="fm-desc">{t('fbDesc')}</p>

        {!success ? (
          <>
            <div style={{ display: 'flex', gap: 8, marginBottom: 2 }}>
              <div style={{ flex: 1 }}>
                <label htmlFor="fb-name" className="ctrl-label" style={{ marginTop: 0 }}>{t('fbName')} <span className="fm-optional">{t('fbOptional')}</span></label>
                <input id="fb-name" autoComplete="name" className="fm-input" type="text" placeholder={t('fbNamePlaceholder')} value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="fb-email" className="ctrl-label" style={{ marginTop: 0 }}>{t('fbEmail')} <span className="fm-optional">{t('fbOptional')}</span></label>
                <input id="fb-email" autoComplete="email" className="fm-input" type="email" placeholder={t('fbEmailPlaceholder')} value={email} onChange={e => setEmail(e.target.value)} />
              </div>
            </div>

            <span className="ctrl-label" id="fb-rating">{t('fbRating')}</span>
            <div className="mode-toggle" role="group" aria-labelledby="fb-rating" style={{ marginBottom: 8 }}>
              {[1,2,3,4,5].map(i => (
                <button key={i} className={`mode-btn${rating === i ? ' active' : ''}`} aria-pressed={rating === i} aria-label={`${i}/5`} onClick={() => setRating(i)}>
                  {'★'.repeat(i)}
                </button>
              ))}
            </div>

            <label htmlFor="fb-message" className="ctrl-label">{t('fbMessage')} <span aria-hidden="true">*</span></label>
            <textarea id="fb-message" required className="fm-textarea" placeholder={t('fbMessagePlaceholder')} value={message} onChange={e => setMessage(e.target.value)} />

            {error && <div role="alert" className="fm-error">{error}</div>}

            <button
              className="btn-action"
              onClick={handleSubmit}
              disabled={submitting}
              style={{ marginTop: 10, borderColor: 'var(--accent)', color: 'var(--accent)', opacity: submitting ? 0.6 : 1, cursor: submitting ? 'default' : 'pointer' }}
            >
              {submitting ? t('fbSending') : t('fbTitle')}
            </button>
          </>
        ) : (
          <div role="status" style={{ textAlign: 'center', padding: '16px 0' }}>
            <div style={{ fontSize: '2rem', marginBottom: 8 }}>✓</div>
            <div style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)', fontSize: '1rem', marginBottom: 6 }}>{t('fbSentTitle')}</div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text)', marginBottom: 14 }}>{t('fbThankYou')}</p>
            <button className="btn-action" onClick={() => setSuccess(false)}>{t('fbSendAnother')}</button>
          </div>
        )}
    </Dialog>
  )
}
