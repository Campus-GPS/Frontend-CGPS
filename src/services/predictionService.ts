/** Prediction accuracy (open to everyone) and the admin predictions page (ADMIN role). */

import { api, apiFile } from './apiClient'
import type {
  PredictionOverview,
  PredictionSettings,
  PublicAccuracy,
  SettingsView,
} from '../types/predictions'

export const getAccuracy = () => api<PublicAccuracy>('GET', '/api/predictions/accuracy')

export const getOverview = () => api<PredictionOverview>('GET', '/api/admin/predictions')

export const retrain = () => api<PredictionOverview>('POST', '/api/admin/predictions/train')

export const getSettings = () => api<SettingsView>('GET', '/api/admin/predictions/settings')

/** Also trains the model again. version: the one that was loaded, so nobody overwrites another admin unseen. */
export const saveSettings = (version: number, settings: PredictionSettings) =>
  api<SettingsView>('PUT', '/api/admin/predictions/settings', { version, settings })

export const emailReport = () => api<{ email: string }>('POST', '/api/admin/predictions/report')

export async function downloadReport(): Promise<void> {
  const url = URL.createObjectURL(await apiFile('/api/admin/predictions/report'))
  const link = document.createElement('a')
  link.href = url
  link.download = 'campus-gps-report.pdf'
  link.click()
  // The browser needs the address for a moment after the click
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
