import { createBrowserRouter, type RouteObject } from 'react-router'
import Layout from './components/Layout.tsx'
import Home from './routes/Home.tsx'
import NotFound from './routes/NotFound.tsx'

/** Each page beyond Home loads its own chunk the first time it is visited. */
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default })

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: Layout,
    ErrorBoundary: NotFound,
    children: [
      { index: true, Component: Home },
      { path: 'role', lazy: page(() => import('./routes/Role.tsx')) },
      { path: 'roadmap', lazy: page(() => import('./routes/Roadmap.tsx')) },
      { path: 'modules', lazy: page(() => import('./routes/Modules.tsx')) },
      { path: 'modules/:id', lazy: page(() => import('./routes/ModulePage.tsx')) },
      { path: 'projects', lazy: page(() => import('./routes/Projects.tsx')) },
      { path: 'projects/:id', lazy: page(() => import('./routes/ProjectPage.tsx')) },
      { path: 'resources', lazy: page(() => import('./routes/Resources.tsx')) },
      { path: 'interview', lazy: page(() => import('./routes/Interview.tsx')) },
      { path: 'career', lazy: page(() => import('./routes/Career.tsx')) },
      { path: 'companies', lazy: page(() => import('./routes/Companies.tsx')) },
      { path: 'docs', lazy: page(() => import('./routes/Docs.tsx')) },
      { path: 'docs/:id', lazy: page(() => import('./routes/DocPage.tsx')) },
      { path: 'progress', lazy: page(() => import('./routes/Progress.tsx')) },
      { path: '*', Component: NotFound },
    ],
  },
]

export const router = createBrowserRouter(routes)
