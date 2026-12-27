import { INTENSITIES, INTENSITY_INFO } from '../types/queue'
import type { Intensity } from '../types/queue'
import '../styles/crowd.css'

/** Five steps that fill up and go from green to red. Grey: nobody reported the crowd recently. */
export default function CrowdBar({ crowd }: { crowd: Intensity | null }) {
  const level = crowd ? INTENSITIES.indexOf(crowd) : -1
  return (
    <div className="crowd">
      <div className={`crowd-bar crowd-level-${level + 1}`} aria-hidden="true">
        {INTENSITIES.map((step, index) => (
          <span key={step} className={index <= level ? 'is-on' : ''} />
        ))}
      </div>
      <span className="crowd-text">
        {crowd ? `${INTENSITY_INFO[crowd].label}, ${INTENSITY_INFO[crowd].people}` : 'Crowd not known yet'}
      </span>
    </div>
  )
}
