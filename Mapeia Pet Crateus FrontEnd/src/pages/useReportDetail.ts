import { useEffect, useState } from 'react'
import { errorMessage, reportDetails } from '../services/api'
import type { DemoReport } from './MyReports'
import type { Report } from './reportTracking'

export function useReportDetail(source: DemoReport | undefined, token: string | undefined) {
  const [result, setResult] = useState<{ id: string; report?: DemoReport; update?: Pick<Report, 'status' | 'history'>; error?: string }>()
  useEffect(() => {
    if (!source?.apiId || !token) return
    const controller = new AbortController()
    const id = source.apiId
    reportDetails(source, token, controller.signal)
      .then((detail) => { if (!controller.signal.aborted) setResult({ id, ...detail }) })
      .catch((error) => { if (!controller.signal.aborted) setResult({ id, error: errorMessage(error) }) })
    return () => controller.abort()
  }, [source, token])

  return source?.apiId && result?.id === source.apiId ? result : undefined
}
