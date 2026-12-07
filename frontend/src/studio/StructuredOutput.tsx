import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/ui'

export function StructuredOutput({ value, label }: { value: object; label: string }) {
  const [copyState, setCopyState] = useState('')
  const json = JSON.stringify(value, null, 2)

  async function copy() {
    try {
      await navigator.clipboard.writeText(json)
      setCopyState('Copied')
    } catch {
      setCopyState('Clipboard unavailable. Select the text to copy it.')
    }
  }

  return (
    <div className="studio-code">
      <div className="studio-code-bar">
        <span>{label}</span>
        <Button type="button" variant="ghost" size="small" onClick={() => void copy()}>
          {copyState === 'Copied' ? <Check size={14} /> : <Copy size={14} />} Copy JSON
        </Button>
      </div>
      {copyState && <p role="status">{copyState}</p>}
      <pre className="code-block" tabIndex={0} aria-label={label}>
        <code>{json}</code>
      </pre>
    </div>
  )
}
