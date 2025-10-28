import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Save, Trash2 } from 'lucide-react';
import type { Database } from '../lib/database.types';

type Project = Database['public']['Tables']['projects']['Row'];

interface ProjectSettingsTabProps {
  project: Project;
  onUpdate: () => void;
  onDelete: () => void;
}

export function ProjectSettingsTab({ project, onUpdate, onDelete }: ProjectSettingsTabProps) {
  const [formData, setFormData] = useState({
    name: project.name,
    branch: project.branch,
    buildCommand: project.build_command,
    outputDirectory: project.output_directory,
    installCommand: project.install_command,
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaveSuccess(false);
    setSaving(true);

    try {
      const { error } = await supabase
        .from('projects')
        .update({
          name: formData.name,
          branch: formData.branch,
          build_command: formData.buildCommand,
          output_directory: formData.outputDirectory,
          install_command: formData.installCommand,
        })
        .eq('id', project.id);

      if (error) throw error;

      setSaveSuccess(true);
      onUpdate();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(
      `Are you sure you want to delete "${project.name}"? This action cannot be undone. All deployments, domains, and environment variables will be permanently deleted.`
    )) return;

    setDeleting(true);

    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', project.id);

      if (error) throw error;
      onDelete();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete project');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSave} className="space-y-6">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Project Settings</h3>

          <div className="space-y-4">
            <div>
              <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 mb-2">
                Project Name
              </label>
              <input
                id="projectName"
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                required
              />
            </div>

            <div>
              <label htmlFor="branch" className="block text-sm font-medium text-gray-700 mb-2">
                Production Branch
              </label>
              <input
                id="branch"
                type="text"
                value={formData.branch}
                onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Commits pushed to this branch will trigger a deployment
              </p>
            </div>

            <div>
              <label htmlFor="installCommand" className="block text-sm font-medium text-gray-700 mb-2">
                Install Command
              </label>
              <input
                id="installCommand"
                type="text"
                value={formData.installCommand}
                onChange={(e) => setFormData({ ...formData, installCommand: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition font-mono text-sm"
                required
              />
            </div>

            <div>
              <label htmlFor="buildCommand" className="block text-sm font-medium text-gray-700 mb-2">
                Build Command
              </label>
              <input
                id="buildCommand"
                type="text"
                value={formData.buildCommand}
                onChange={(e) => setFormData({ ...formData, buildCommand: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition font-mono text-sm"
                required
              />
            </div>

            <div>
              <label htmlFor="outputDirectory" className="block text-sm font-medium text-gray-700 mb-2">
                Output Directory
              </label>
              <input
                id="outputDirectory"
                type="text"
                value={formData.outputDirectory}
                onChange={(e) => setFormData({ ...formData, outputDirectory: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition font-mono text-sm"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                The directory where your build output is located
              </p>
            </div>
          </div>
        </div>

        {saveError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {saveError}
          </div>
        )}

        {saveSuccess && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
            Settings saved successfully
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-3 rounded-lg hover:from-blue-600 hover:to-blue-700 transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      <div className="pt-8 border-t border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Danger Zone</h3>
        <p className="text-sm text-gray-600 mb-4">
          Deleting a project is permanent and cannot be undone.
        </p>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="flex items-center space-x-2 bg-red-600 text-white px-6 py-3 rounded-lg hover:bg-red-700 transition disabled:opacity-50"
        >
          <Trash2 className="w-4 h-4" />
          <span>{deleting ? 'Deleting...' : 'Delete Project'}</span>
        </button>
      </div>
    </div>
  );
}
