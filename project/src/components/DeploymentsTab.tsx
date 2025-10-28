import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Play, CheckCircle, XCircle, Clock, AlertCircle, ExternalLink, Rocket } from 'lucide-react';
import type { Database } from '../lib/database.types';

type Deployment = Database['public']['Tables']['deployments']['Row'];

interface DeploymentsTabProps {
  projectId: string;
}

export function DeploymentsTab({ projectId }: DeploymentsTabProps) {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  const [deploying, setDeploying] = useState(false);

  useEffect(() => {
    loadDeployments();

    const channel = supabase
      .channel('deployments')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'deployments',
        filter: `project_id=eq.${projectId}`
      }, () => {
        loadDeployments();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId]);

  const loadDeployments = async () => {
    try {
      const { data, error } = await supabase
        .from('deployments')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDeployments(data || []);
    } catch (error) {
      console.error('Error loading deployments:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerDeployment = async () => {
    setDeploying(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/trigger-deployment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ project_id: projectId }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to trigger deployment');
      }

      await loadDeployments();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to trigger deployment');
    } finally {
      setDeploying(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'building':
        return <Clock className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'pending':
        return <AlertCircle className="w-5 h-5 text-yellow-500" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-100 text-green-700';
      case 'failed':
        return 'bg-red-100 text-red-700';
      case 'building':
        return 'bg-blue-100 text-blue-700';
      case 'pending':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (deployments.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="flex justify-center mb-4">
          <div className="bg-gray-100 p-4 rounded-full">
            <Play className="w-8 h-8 text-gray-400" />
          </div>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">No deployments yet</h3>
        <p className="text-gray-600 mb-4">
          Push to your repository or trigger a manual deployment
        </p>
        <button
          onClick={handleTriggerDeployment}
          disabled={deploying}
          className="inline-flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-3 rounded-lg hover:from-blue-600 hover:to-blue-700 transition disabled:opacity-50"
        >
          <Rocket className="w-4 h-4" />
          <span>{deploying ? 'Deploying...' : 'Deploy Now'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={handleTriggerDeployment}
          disabled={deploying}
          className="flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg hover:from-blue-600 hover:to-blue-700 transition disabled:opacity-50"
        >
          <Rocket className="w-4 h-4" />
          <span>{deploying ? 'Deploying...' : 'Deploy Now'}</span>
        </button>
      </div>
      {deployments.map((deployment) => (
        <div
          key={deployment.id}
          className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3 flex-1">
              <div className="mt-0.5">
                {getStatusIcon(deployment.status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-1">
                  <span className="font-mono text-sm text-gray-900">
                    {deployment.commit_sha.substring(0, 7)}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(deployment.status)}`}>
                    {deployment.status}
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-2 truncate">
                  {deployment.commit_message || 'No commit message'}
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-gray-500">
                  <span>Branch: {deployment.branch}</span>
                  {deployment.build_time > 0 && (
                    <span>Duration: {formatDuration(deployment.build_time)}</span>
                  )}
                  <span>
                    {new Date(deployment.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
            {deployment.deploy_url && (
              <a
                href={deployment.deploy_url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-4 p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                title="Visit deployment"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
          {deployment.build_logs && deployment.status === 'failed' && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <div className="bg-gray-50 rounded-lg p-4 overflow-x-auto">
                <pre className="text-xs text-gray-800 font-mono whitespace-pre-wrap">
                  {deployment.build_logs}
                </pre>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
