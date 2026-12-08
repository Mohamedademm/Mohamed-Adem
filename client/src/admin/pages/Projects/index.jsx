import { Route, Routes } from 'react-router-dom';
import ProjectForm from './ProjectForm.jsx';
import ProjectList from './ProjectList.jsx';

/** Monte sous /admin/projects/* (derriere RequireAdmin) : liste, creation, edition. */
export default function Projects() {
  return (
    <Routes>
      <Route index element={<ProjectList />} />
      <Route path="new" element={<ProjectForm mode="create" />} />
      <Route path="edit/:slug" element={<ProjectForm mode="edit" />} />
    </Routes>
  );
}
