import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { usePageMeta } from '../lib/meta.ts'

export default function NotFound() {
  const error = useRouteError()
  const crashed = error && !(isRouteErrorResponse(error) && error.status === 404)
  usePageMeta(crashed ? 'Something went wrong' : 'Page not found')
  return (
    <div className="page not-found">
      <p className="kicker">{crashed ? 'Error' : '404'}</p>
      <h1>{crashed ? 'Something went wrong' : "That page isn't here"}</h1>
      <p className="lede">
        {crashed ? 'Reload the page. Your progress is safe in this browser.' : 'The link may be old. Start from the roadmap or search with the / key.'}
      </p>
      <p className="cta-row">
        <a className="btn btn-primary" href="/">
          Home
        </a>
        <Link className="btn" to="/roadmap">
          Roadmap
        </Link>
      </p>
    </div>
  )
}
