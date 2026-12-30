import { useRef, useState } from 'react'
import { CloudUpload, FileImage, FileText, X } from 'lucide-react'
import { ACCEPTED_EXTENSIONS } from '../../utils/validation'
import { FieldError } from '../feedback'

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const IMAGE_PATTERN = /\.jpe?g$/i

/**
 * Click / drag-and-drop / keyboard file picker.
 * Validation is the parent's job: onSelect receives the first chosen file.
 */
export function FileDropzone({ file, error, errorId, disabled = false, onSelect, onRemove }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)

  const pick = (files) => {
    const first = files?.[0]
    if (first) onSelect(first)
  }

  const handleChange = (event) => {
    pick(event.target.files)
    // Reset so choosing the same file again still fires a change event.
    event.target.value = ''
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    if (disabled) return
    pick(event.dataTransfer?.files)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    if (!disabled) setDragging(true)
  }

  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return
    setDragging(false)
  }

  const Icon = file && IMAGE_PATTERN.test(file.name) ? FileImage : FileText

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS.join(',')}
        onChange={handleChange}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
      />

      {file ? (
        // Dropping another file here replaces the current one instead of letting the browser open it.
        <div
          onDragOver={handleDragOver}
          onDragEnter={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex items-center gap-4 rounded-xl border p-4 transition-colors ${
            dragging ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-slate-50/80'
          }`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900" title={file.name}>{file.name}</p>
            <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">{formatFileSize(file.size)}</p>
          </div>
          <button type="button" className="ghost-button min-h-11 shrink-0 sm:min-h-0" onClick={onRemove} disabled={disabled} aria-label={`Remove ${file.name}`}>
            <X className="h-4 w-4" aria-hidden="true" />
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragEnter={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-describedby={error ? errorId : undefined}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            dragging
              ? 'border-blue-600 bg-blue-50'
              : error
                ? 'border-red-300 bg-red-50/40 hover:bg-red-50/70'
                : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40 focus-visible:border-blue-600'
          }`}
        >
          <CloudUpload className={`pointer-events-none h-9 w-9 ${dragging ? 'text-blue-700' : 'text-slate-400'}`} aria-hidden="true" />
          <span className="pointer-events-none text-sm font-bold text-slate-800">
            <span className="[@media(pointer:coarse)]:hidden">
              Drop a file here or <span className="text-blue-700">browse</span>
            </span>
            <span className="hidden [@media(pointer:coarse)]:inline">
              Tap to <span className="text-blue-700">choose a file</span>
            </span>
          </span>
          <span className="pointer-events-none text-xs font-medium text-slate-500">PDF, DOCX or JPEG, up to 10 MB</span>
        </button>
      )}

      <FieldError id={errorId} message={error} />
    </div>
  )
}
