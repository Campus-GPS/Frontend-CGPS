import { useEffect, useState } from 'react'
import AdminLayout from '../components/admin/AdminLayout'
import type { AdminPageProps } from '../components/admin/AdminLayout'
import PlaceStopForm from '../components/PlaceStopForm'
import { LearnedPanel } from '../components/predictions/ComparisonPanels'
import SettingsForm from '../components/predictions/SettingsForm'
import { getOverview, getSettings, retrain } from '../services/predictionService'
import { BUS_STOP_LABELS } from '../types/busStops'
import type { PredictionOverview, SettingsView } from '../types/predictions'
import { errorMessage } from '../utils/errorMessage'

export default function AdminSettingsPage({ onNavigate, user }: AdminPageProps) {
  const [overview, setOverview] = useState<PredictionOverview | null>(null)
  const [settings, setSettings] = useState<SettingsView | null>(null)
  const [training, setTraining] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const fail = (err: unknown) => {
      if (active) setError(errorMessage(err))
    }
    // Apart from each other: the settings stay usable when there is no trained model yet
    getOverview()
      .then((data) => {
        if (active) setOverview(data)
      })
      .catch(fail)
    getSettings()
      .then((data) => {
        if (active) setSettings(data)
      })
      .catch(fail)
    return () => {
      active = false
    }
  }, [])

  async function handleSaved(view: SettingsView) {
    setSettings(view)
    setError(null)
    setNotice('Settings saved and the model trained again.')
    try {
      setOverview(await getOverview())
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function handleTrain() {
    setTraining(true)
    setError(null)
    setNotice(null)
    try {
      setOverview(await retrain())
      setNotice('The model was trained again on all waits.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setTraining(false)
    }
  }

  return (
    <AdminLayout
      onNavigate={onNavigate}
      user={user}
      current="/admin/settings"
      intro="What the predictions start from, the email report, and where the bus stops are."
      error={error}
      notice={notice}
    >
      {settings && <SettingsForm key={settings.version} saved={settings} onSaved={handleSaved} />}
      {overview && (
        <LearnedPanel overview={overview}>
          <button type="button" className="btn" disabled={training} onClick={handleTrain}>
            {training ? 'Training...' : 'Train again now'}
          </button>
        </LearnedPanel>
      )}
      <PlaceStopForm
        onPlaced={(stop) => {
          setError(null)
          setNotice(`${BUS_STOP_LABELS[stop]} saved.`)
        }}
      />
    </AdminLayout>
  )
}
