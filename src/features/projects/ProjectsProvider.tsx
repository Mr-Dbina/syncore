import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { onOfflineChange } from '@/lib/offlineStore';

import { listProjects } from './projectService';

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt?: Date | null;
}

interface ProjectsValue {
  projects: ProjectSummary[];
  loaded: boolean;
  byId: Map<string, ProjectSummary>;
  reload: () => Promise<ProjectSummary[]>;
}

const ProjectsContext = createContext<ProjectsValue | null>(null);

// Q-4 cache for project chips and pickers. Keyed by uid so sign-out drops another user's names.
export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [state, setState] = useState<{ uid: string | null; projects: ProjectSummary[]; loaded: boolean }>({
    uid: null,
    projects: [],
    loaded: false,
  });

  const reload = useCallback(async () => {
    if (!uid) return [];
    const projects = await listProjects(uid);
    setState({ uid, projects, loaded: true });
    return projects;
  }, [uid]);

  // Another user's cached names are hidden by the uid check in the memo below.
  useEffect(() => {
    if (!uid) return;
    let active = true;
    listProjects(uid)
      .then((projects) => {
        if (active) setState({ uid, projects, loaded: true });
      })
      .catch(() => {
        if (active) setState({ uid, projects: [], loaded: true });
      });
    const stop = onOfflineChange(() => void reload().catch(() => []));
    return () => {
      active = false;
      stop();
    };
  }, [uid, reload]);

  const value = useMemo<ProjectsValue>(() => {
    const projects = state.uid === uid ? state.projects : [];
    return {
      projects,
      loaded: state.uid === uid && state.loaded,
      byId: new Map(projects.map((item) => [item.id, item])),
      reload,
    };
  }, [state, uid, reload]);

  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}

export function useProjects(): ProjectsValue {
  const value = useContext(ProjectsContext);
  if (!value) throw new Error('useProjects must be used inside ProjectsProvider');
  return value;
}
