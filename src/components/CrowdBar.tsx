import { INTENSITIES, INTENSITY_INFO } from '../types/queue'
import type { Intensity, UsualCrowd } from '../types/queue'
import '../styles/crowd.css'

/** "Usually medium around now, 14-40 people" */
function describeUsual({ intensity, aroundNow }: UsualCrowd): string {
  const { label, people } = INTENSITY_INFO[intensity]
  const level = intensity === 'no-queue' ? label : label.replace(' crowd', '')
  return `Usually ${level.toLowerCase()}${aroundNow ? ' around now' : ''}, ${people}`
}

/**
 * Five steps that fill up and go from green to red. Without a recent report they are paler and show the usual crowd;
 * grey means nobody ever reported one.
 */
export default function CrowdBar({ crowd, usual }: { crowd: Intensity | null; usual?: UsualCrowd | null }) {
  const shown = crowd ?? usual?.intensity
  const level = shown ? INTENSITIES.indexOf(shown) : -1
  return (
    <div className={`crowd ${crowd ? '' : 'is-usual'}`}>
      <div className={`crowd-bar crowd-level-${level + 1}`} aria-hidden="true">
        {INTENSITIES.map((step, index) => (
          <span key={step} className={index <= level ? 'is-on' : ''} />
        ))}
      </div>
      <span className="crowd-text">
        {crowd
          ? `${INTENSITY_INFO[crowd].label}, ${INTENSITY_INFO[crowd].people}`
          : usual
            ? describeUsual(usual)
            : 'No crowd reports yet'}
      </span>
    </div>
  )
}
