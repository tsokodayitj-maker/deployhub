import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Globe, CheckCircle, AlertCircle, Copy, Trash2, X } from 'lucide-react';
import type { Database } from '../lib/database.types';

type Domain = Database['public']['Tables']['domains']['Row'];

interface DomainsTabProps {
  projectId: string;
}

export function DomainsTab({ projectId }: DomainsTabProps) {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    loadDomains();
  }, [projectId]);

  const loadDomains = async () => {
    try {
      const { data, error } = await supabase
        .from('domains')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDomains(data || []);
    } catch (error) {
      console.error('Error loading domains:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAddLoading(true);

    try {
      const cleanDomain = newDomain.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');

      if (!/^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,}$/.test(cleanDomain)) {
        setAddError('Please enter a valid domain name');
        setAddLoading(false);
        return;
      }

      const { error } = await supabase.from('domains').insert({
        project_id: projectId,
        domain: cleanDomain,
        is_verified: false,
        ssl_status: 'pending',
      });

      if (error) {
        if (error.code === '23505') {
          setAddError('This domain is already in use');
        } else {
          throw error;
        }
        setAddLoading(false);
        return;
      }

      setNewDomain('');
      setShowAddModal(false);
      loadDomains();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add domain');
    } finally {
      setAddLoading(false);
    }
  };

  const handleDeleteDomain = async (domainId: string) => {
    if (!confirm('Are you sure you want to delete this domain?')) return;

    try {
      const { error } = await supabase
        .from('domains')
        .delete()
        .eq('id', domainId);

      if (error) throw error;
      loadDomains();
    } catch (error) {
      console.error('Error deleting domain:', error);
    }
  };

  const handleVerifyDomain = async (domainId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/verify-domain`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ domain_id: domainId }),
        }
      );

      const result = await response.json();

      if (result.verified) {
        alert('Domain verified successfully!');
      } else {
        alert(`Domain verification failed:\n${result.details}`);
      }

      loadDomains();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to verify domain');
    }
  };

  const copyToClipboard = (text: string, domainId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedToken(domainId);
    setTimeout(() => setCopiedToken(null), 2000);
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
          <h3 className="text-lg font-semibold text-gray-900">Custom Domains</h3>
          <p className="text-sm text-gray-600 mt-1">
            Add custom domains to your project
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg hover:from-blue-600 hover:to-blue-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Domain</span>
        </button>
      </div>

      {domains.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
          <div className="flex justify-center mb-4">
            <div className="bg-gray-100 p-4 rounded-full">
              <Globe className="w-8 h-8 text-gray-400" />
            </div>
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No custom domains</h3>
          <p className="text-gray-600 mb-4">
            Add a custom domain to make your site accessible from your own URL
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center space-x-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-lg hover:from-blue-600 hover:to-blue-700 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Your First Domain</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {domains.map((domain) => (
            <div key={domain.id} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start space-x-3">
                  <Globe className="w-5 h-5 text-gray-600 mt-0.5" />
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-gray-900">{domain.domain}</span>
                      {domain.is_verified ? (
                        <CheckCircle className="w-4 h-4 text-green-500" title="Verified" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-yellow-500" title="Pending verification" />
                      )}
                    </div>
                    <div className="flex items-center space-x-4 mt-1 text-xs text-gray-500">
                      <span className={`px-2 py-0.5 rounded-full ${
                        domain.ssl_status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        SSL: {domain.ssl_status}
                      </span>
                      <span>Added {new Date(domain.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteDomain(domain.id)}
                  className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {!domain.is_verified && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-medium text-blue-900 mb-2">DNS Configuration</h4>
                  <p className="text-sm text-blue-800 mb-3">
                    Add the following DNS records to your domain provider:
                  </p>
                  <div className="space-y-2 mb-3">
                    <div className="bg-white rounded p-3 font-mono text-sm">
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-gray-600">Type:</span> <span className="text-gray-900">A</span>
                          <span className="mx-4 text-gray-600">Name:</span> <span className="text-gray-900">@</span>
                          <span className="mx-4 text-gray-600">Value:</span> <span className="text-gray-900">YOUR_CONTABO_IP</span>
                        </div>
                        <button
                          onClick={() => copyToClipboard('YOUR_CONTABO_IP', domain.id)}
                          className="p-1 hover:bg-gray-100 rounded"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="bg-white rounded p-3 font-mono text-sm">
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-gray-600">Type:</span> <span className="text-gray-900">TXT</span>
                          <span className="mx-4 text-gray-600">Name:</span> <span className="text-gray-900">_deployhub</span>
                          <span className="mx-4 text-gray-600">Value:</span> <span className="text-gray-900">{domain.verification_token}</span>
                        </div>
                        <button
                          onClick={() => copyToClipboard(domain.verification_token, domain.id)}
                          className="p-1 hover:bg-gray-100 rounded"
                        >
                          {copiedToken === domain.id ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-blue-700">
                      DNS changes may take up to 24-48 hours to propagate
                    </p>
                    <button
                      onClick={() => handleVerifyDomain(domain.id)}
                      className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition"
                    >
                      Verify Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900">Add Custom Domain</h3>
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

            <form onSubmit={handleAddDomain}>
              <div className="mb-4">
                <label htmlFor="domain" className="block text-sm font-medium text-gray-700 mb-2">
                  Domain Name
                </label>
                <input
                  id="domain"
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  placeholder="example.com"
                  required
                />
                <p className="text-xs text-gray-500 mt-2">
                  Enter your domain without http:// or https://
                </p>
              </div>

              {addError && (
                <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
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
                  {addLoading ? 'Adding...' : 'Add Domain'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
