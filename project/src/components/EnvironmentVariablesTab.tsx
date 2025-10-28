import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Eye, EyeOff, Trash2, X } from 'lucide-react';
import type { Database } from '../lib/database.types';

type EnvVar = Database['public']['Tables']['environment_variables']['Row'];

interface EnvironmentVariablesTabProps {
  projectId: string;
}

export function EnvironmentVariablesTab({ projectId }: EnvironmentVariablesTabProps) {
  const [envVars, setEnvVars] = useState<EnvVar[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [visibleValues, setVisibleValues] = useState<Set<string>>(new Set());
  const [newVar, setNewVar] = useState({ key: '', value: '', isSecret: true });
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');

  useEffect(() => {
    loadEnvVars();
  }, [projectId]);

  const loadEnvVars = async () => {
    try {
      const { data, error } = await supabase
        .from('environment_variables')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setEnvVars(data || []);
    } catch (error) {
      console.error('Error loading environment variables:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddEnvVar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAddLoading(true);

    try {
      if (!/^[A-Z_][A-Z0-9_]*$/.test(newVar.key)) {
        setAddError('Variable names must be uppercase letters, numbers, and underscores only');
        setAddLoading(false);
        return;
      }

      const { error } = await supabase.from('environment_variables').insert({
        project_id: projectId,
        key: newVar.key,
        value: newVar.value,
        is_secret: newVar.isSecret,
      });

      if (error) {
        if (error.code === '23505') {
          setAddError('A variable with this name already exists');
        } else {
          throw error;
        }
        setAddLoading(false);
        return;
      }

      setNewVar({ key: '', value: '', isSecret: true });
      setShowAddModal(false);
      loadEnvVars();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add environment variable');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteEnvVar = async (varId: string) => {
    if (!confirm('Are you sure you want to delete this environment variable?')) return;

    try {
      const { error } = await supabase
        .from('environment_variables')
        .delete()
        .eq('id', varId);

      if (error) throw error;
      loadEnvVars();
    } catch (error) {
      console.error('Error deleting environment variable:', error);
    }
  };

  const toggleValueVisibility = (varId: string) => {
    setVisibleValues((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(varId)) {
        newSet.delete(varId);
      } else {
        newSet.add(varId);
      }
      return newSet;
    });
  };

  const maskValue = (value: string) => {
    return '•'.repeat(Math.min(value.length, 20));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Environment Variables</h3>
          <p className="text-sm text-gray-600 mt-1">
            Manage environment variables for your project
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg hover:from-blue-600 hover:to-blue-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Variable</span>
        </button>
      </div>

      {envVars.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
          <div className="flex justify-center mb-4">
            <div className="bg-gray-100 p-4 rounded-full">
              <Plus className="w-8 h-8 text-gray-400" />
            </div>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No environment variables</h3>
          <p className="text-gray-600 mb-4">
            Add environment variables to configure your application
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg hover:from-blue-600 hover:to-blue-700 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Your First Variable</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {envVars.map((envVar) => (
            <div
              key={envVar.id}
              className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-medium text-gray-900 mb-1">
                    {envVar.key}
                  </div>
                  <div className="font-mono text-sm text-gray-600 break-all">
                    {envVar.is_secret && !visibleValues.has(envVar.id)
                      ? maskValue(envVar.value)
                      : envVar.value}
                  </div>
                </div>
                <div className="flex items-center space-x-2 ml-4">
                  {envVar.is_secret && (
                    <button
                      onClick={() => toggleValueVisibility(envVar.id)}
                      className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
                      title={visibleValues.has(envVar.id) ? 'Hide value' : 'Show value'}
                    >
                      {visibleValues.has(envVar.id) ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteEnvVar(envVar.id)}
                    className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    title="Delete variable"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900">Add Environment Variable</h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setAddError('');
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddEnvVar} className="space-y-4">
              <div>
                <label htmlFor="varKey" className="block text-sm font-medium text-gray-700 mb-2">
                  Variable Name
                </label>
                <input
                  id="varKey"
                  type="text"
                  value={newVar.key}
                  onChange={(e) => setNewVar({ ...newVar, key: e.target.value.toUpperCase() })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition font-mono"
                  placeholder="API_KEY"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Use uppercase letters, numbers, and underscores
                </p>
              </div>

              <div>
                <label htmlFor="varValue" className="block text-sm font-medium text-gray-700 mb-2">
                  Value
                </label>
                <textarea
                  id="varValue"
                  value={newVar.value}
                  onChange={(e) => setNewVar({ ...newVar, value: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition font-mono"
                  placeholder="your-secret-value"
                  rows={3}
                  required
                />
              </div>

              <div className="flex items-center">
                <input
                  id="isSecret"
                  type="checkbox"
                  checked={newVar.isSecret}
                  onChange={(e) => setNewVar({ ...newVar, isSecret: e.target.checked })}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="isSecret" className="ml-2 text-sm text-gray-700">
                  Mark as secret (hide value by default)
                </label>
              </div>

              {addError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {addError}
                </div>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setAddError('');
                  }}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addLoading}
                  className="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition disabled:opacity-50"
                >
                  {addLoading ? 'Adding...' : 'Add Variable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
