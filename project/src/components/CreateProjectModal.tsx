import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { X, Github, Settings as SettingsIcon } from 'lucide-react';

interface CreateProjectModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateProjectModal({ onClose, onSuccess }: CreateProjectModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<'repo' | 'config'>('repo');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    githubRepoUrl: '',
    githubRepoName: '',
    branch: 'main',
    buildCommand: 'npm run build',
    outputDirectory: 'dist',
    installCommand: 'npm install',
    framework: 'react',
  });

  const detectFramework = (repoName: string) => {
    const lowerRepo = repoName.toLowerCase();
    if (lowerRepo.includes('vue')) return 'vue';
    if (lowerRepo.includes('next')) return 'nextjs';
    if (lowerRepo.includes('nuxt')) return 'nuxt';
    if (lowerRepo.includes('svelte')) return 'svelte';
    return 'react';
  };

  const handleRepoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.githubRepoUrl) {
      setError('Please enter a GitHub repository URL');
      return;
    }

    try {
      const url = new URL(formData.githubRepoUrl);
      const pathParts = url.pathname.split('/').filter(Boolean);

      if (pathParts.length < 2) {
        setError('Invalid GitHub repository URL');
        return;
      }

      const repoName = `${pathParts[0]}/${pathParts[1]}`;
      const framework = detectFramework(pathParts[1]);

      setFormData({
        ...formData,
        name: pathParts[1],
        githubRepoName: repoName,
        framework,
      });

      setStep('config');
    } catch {
      setError('Invalid GitHub repository URL');
    }
  };

  const generateSubdomain = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 30);
  };

  const handleConfigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!user) throw new Error('User not authenticated');

      const subdomain = generateSubdomain(formData.name);

      const { data: existingProject } = await supabase
        .from('projects')
        .select('id')
        .eq('subdomain', subdomain)
        .maybeSingle();

      if (existingProject) {
        setError('A project with this name already exists. Please choose a different name.');
        setLoading(false);
        return;
      }

      const { error: insertError } = await supabase.from('projects').insert({
        user_id: user.id,
        name: formData.name,
        github_repo_url: formData.githubRepoUrl,
        github_repo_name: formData.githubRepoName,
        branch: formData.branch,
        build_command: formData.buildCommand,
        output_directory: formData.outputDirectory,
        install_command: formData.installCommand,
        framework: formData.framework,
        status: 'active',
        subdomain,
      });

      if (insertError) throw insertError;

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">
            {step === 'repo' ? 'Import Repository' : 'Configure Project'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {step === 'repo' ? (
            <form onSubmit={handleRepoSubmit} className="space-y-6">
              <div>
                <div className="flex items-center space-x-2 mb-4">
                  <Github className="w-5 h-5 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">
                    Connect your GitHub repository
                  </span>
                </div>

                <label htmlFor="repoUrl" className="block text-sm font-medium text-gray-700 mb-2">
                  Repository URL
                </label>
                <input
                  id="repoUrl"
                  type="url"
                  value={formData.githubRepoUrl}
                  onChange={(e) => setFormData({ ...formData, githubRepoUrl: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  placeholder="https://github.com/username/repository"
                  required
                />
                <p className="text-sm text-gray-500 mt-2">
                  Enter the full URL of your GitHub repository
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition"
                >
                  Continue
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleConfigSubmit} className="space-y-6">
              <div>
                <div className="flex items-center space-x-2 mb-4">
                  <SettingsIcon className="w-5 h-5 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">
                    Build configuration
                  </span>
                </div>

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
                      Branch to Deploy
                    </label>
                    <input
                      id="branch"
                      type="text"
                      value={formData.branch}
                      onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="framework" className="block text-sm font-medium text-gray-700 mb-2">
                      Framework
                    </label>
                    <select
                      id="framework"
                      value={formData.framework}
                      onChange={(e) => setFormData({ ...formData, framework: e.target.value })}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                    >
                      <option value="react">React</option>
                      <option value="vue">Vue</option>
                      <option value="nextjs">Next.js</option>
                      <option value="nuxt">Nuxt</option>
                      <option value="svelte">Svelte</option>
                      <option value="static">Static HTML</option>
                    </select>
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
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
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
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                      required
                    />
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
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                      required
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setStep('repo')}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition disabled:opacity-50"
                >
                  {loading ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
