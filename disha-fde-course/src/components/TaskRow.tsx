import { Link } from 'react-router'
import type { Task } from '../content/types.ts'
import { hoursLabel, resourceById } from '../lib/content.ts'
import { Check } from './ui.tsx'

export default function TaskRow({ task }: { task: Task }) {
  const resource = task.resourceId ? resourceById.get(task.resourceId) : undefined
  return (
    <li className="task">
      <Check id={task.id} label={task.label}>
        <span className="task-label">{task.label}</span>
      </Check>
      <span className="task-side">
        {task.to && (
          <Link to={task.to} className="task-link">
            Open<span className="sr-only">: {task.label}</span>
          </Link>
        )}
        {resource && (
          <a href={resource.url} target="_blank" rel="noopener noreferrer" className="task-link" title={resource.title}>
            {resource.provider}
            <span className="sr-only">: {resource.title} (opens in a new tab)</span>
          </a>
        )}
        <span className="task-hours">{hoursLabel(task.hours)}</span>
      </span>
    </li>
  )
}
