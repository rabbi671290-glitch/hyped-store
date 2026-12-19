import { useRef, useState } from 'react'
import { Image as ImageIcon, Link2, Loader2, Trash2, Upload } from 'lucide-react'
import { useShop } from '../../lib/shop'
import { IMAGE_ACCEPT, uploadImageFile } from '../../lib/image'
import { classNames } from '../../lib/format'

interface ImageFieldProps {
  label: string
  value: string
  onChange: (url: string) => void
  hint?: string
  tall?: boolean
  maxDim?: number
  required?: boolean
}

const URL_RE = /^(https?:\/\/|\/(?:uploads|images)\/)/i

export function ImageField({
  label,
  value,
  onChange,
  hint,
  tall = false,
  maxDim = 1600,
  required = false,
}: ImageFieldProps) {
  const { toast } = useShop()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [urlMode, setUrlMode] = useState(false)
  const [url, setUrl] = useState('')

  async function handleFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const uploaded = await uploadImageFile(file, maxDim, 0.84)
      onChange(uploaded)
      toast('Image uploaded.', 'success')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Upload failed.', 'error')
    } finally {
      setBusy(false)
    }
  }

  function applyUrl() {
    const next = url.trim()
    if (!URL_RE.test(next)) {
      toast('Paste a full https:// image URL or a /images/… path.', 'error')
      return
    }
    onChange(next)
    setUrl('')
    setUrlMode(false)
  }

  return (
    <div className="image-field">
      <div className="image-field-head">
        <div>
          <span className="field-label">
            {label} {required && <em>*</em>}
          </span>
          {hint && <small className="field-hint">{hint}</small>}
        </div>
        <div className="image-field-btns">
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              void handleFile(f)
            }}
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            {busy ? <Loader2 size={15} className="spin" /> : <Upload size={15} />}
            {busy ? 'Uploading…' : value ? 'Replace' : 'Upload'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setUrlMode((v) => !v)}
            disabled={busy}
          >
            <Link2 size={15} /> URL
          </button>
          {value && (
            <button
              type="button"
              className="btn btn-outline btn-sm btn-icon-danger"
              onClick={() => onChange('')}
              disabled={busy}
              aria-label={`Remove ${label.toLowerCase()}`}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      <div className={classNames('image-field-preview', tall && 'tall')}>
        {value ? (
          <img src={value} alt="" />
        ) : (
          <span className="image-field-empty">
            {busy ? <Loader2 size={22} className="spin" /> : <ImageIcon size={22} />}
            {busy ? 'Uploading image…' : 'No image selected'}
          </span>
        )}
        {busy && value && (
          <span className="image-field-busy">
            <Loader2 size={18} className="spin" /> Replacing…
          </span>
        )}
      </div>

      {urlMode && (
        <div className="url-row">
          <input
            className="input"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://images.example.com/photo.jpg"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                applyUrl()
              }
            }}
          />
          <button type="button" className="btn btn-dark btn-sm" onClick={applyUrl}>
            Use image
          </button>
        </div>
      )}
    </div>
  )
}
