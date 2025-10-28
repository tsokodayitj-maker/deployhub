import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Globe, Github, Clock, ExternalLink, Settings, Key, Trash2 } from 'lucide-react';
import { DeploymentsTab } from './DeploymentsTab';
import { DomainsTab } from './DomainsTab';
import { EnvironmentVariablesTab } from './EnvironmentVariablesTab';
import { ProjectSettingsTab } from './ProjectSettingsTab';
import type { Database } from '../lib/database.types';

type Project = Database['public']['Tables']['projects']['Row'];

interface ProjectDetailsProps {
  projectId: string;
  onBack: () => void;
}

export function ProjectDetails({ projectId, onBack }: ProjectDetailsProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'deployments' | 'domains' | 'env' | 'settings'>('deployments');

  useEffect(() => {
    loadProject();
  }, [projectId]);

  const loadProject = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .maybeSingle();

      if (error) throw error;
      setProject(data);
    } catch (error) {
      console.error('Error loading project:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">Project not found</p>
        <button
          onClick={onBack}
          className="mt-4 text-blue-600 hover:text-blue-700 font-medium"
        >
          Go back
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={onBack}
        className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="font-medium">Back to Projects</span>
      </button>

      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{project.name}</h1>
            <div className="flex flex-wrap gap-4 text-sm text-gray-600">
              <div className="flex items-center space-x-2">
                <Github className="w-4 h-4" />
                <span>{project.github_repo_name}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Globe className="w-4 h-4" />
                <a
                  href={`https://${project.subdomain}.deployhub.dev`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                >
                  <span>{project.subdomain}.deployhub.dev</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4" />
                <span>Branch: {project.branch}</span>
              </div>
            </div>
          </div>
          <div className={`px-3 py-1 rounded-full text-sm font-medium ${
            project.status === 'active'
              ? 'bg-green-100 text-green-700'
              : project.status === 'paused'
              ? 'bg-yellow-100 text-yellow-700'
              : 'bg-red-100 text-red-700'
          }`}>
            {project.status}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-1 px-6">
            <button
              onClick={() => setActiveTab('deployments')}
              className={`px-4 py-4 font-medium text-sm border-b-2 transition ${
                activeTab === 'deployments'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              Deployments
            </button>
            <button
              onClick={() => setActiveTab('domains')}
              className={`px-4 py-4 font-medium text-sm border-b-2 transition ${
                activeTab === 'domains'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Globe className="w-4 h-4" />
                <span>Domains</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('env')}
              className={`px-4 py-4 font-medium text-sm border-b-2 transition ${
                activeTab === 'env'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Key className="w-4 h-4" />
                <span>Environment Variables</span>
              </div>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-4 font-medium text-sm border-b-2 transition ${
                activeTab === 'settings'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <div className="flex items-center space-x-2">
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </div>
            </button>
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'deployments' && <DeploymentsTab projectId={projectId} />}
          {activeTab === 'domains' && <DomainsTab projectId={projectId} />}
          {activeTab === 'env' && <EnvironmentVariablesTab projectId={projectId} />}
          {activeTab === 'settings' && (
            <ProjectSettingsTab project={project} onUpdate={loadProject} onDelete={onBack} />
          )}
        </div>
      </div>
    </div>
  );
}
