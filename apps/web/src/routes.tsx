// The app's pages (ADR-0057). Every page renders inside the Layout.

import { Navigate, type RouteObject } from 'react-router';
import { Layout } from './components/Layout';
import { NewObjectPage } from './pages/NewObjectPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ObjectPage } from './pages/ObjectPage';
import { ObjectsPage } from './pages/ObjectsPage';
import { RecordPage } from './pages/RecordPage';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/objects" replace /> },
      { path: 'objects', element: <ObjectsPage /> },
      { path: 'objects/new', element: <NewObjectPage /> },
      { path: 'objects/:object', element: <ObjectPage /> },
      { path: 'data/:object/new', element: <RecordPage /> },
      { path: 'data/:object/:id', element: <RecordPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
